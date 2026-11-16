-- =============================================================================
--  MIGRATION 11 — AGGREGATES, ADMIN STATS, VECTOR SEARCH, AUDIT ACTOR, CRON
-- =============================================================================
--  Applied after 10_rls_hardening.sql. Every object here is additive, so the
--  API can ship first and this file can land on a live database without a
--  coordinated deploy: the backend probes each capability and falls back to
--  the previous query shape when it is missing (see core/probes.py).
--
--  What it replaces, and why:
--
--   * fn_reviews_summary   the storefront used to download up to 1,000 review
--                          rows to compute three numbers on every device page.
--   * vw_category_device_counts / fn_admin_stats
--                          the home page and the admin dashboard issued one
--                          COUNT per category (8-12 and 24+ round trips).
--   * fn_match_device_embeddings / fn_match_knowledge_chunks
--                          similarity was computed in Python over every
--                          embedding row, i.e. the whole `device_embeddings`
--                          and `rag_knowledge_chunks` tables in application
--                          memory on each AI request. pgvector's HNSW indexes
--                          were never used.
--   * audit_log.actor_label  admin writes recorded `user_id = NULL`, so the
--                          audit trail could not say which operator acted.
--   * pg_cron             expired concurrency holds and old idempotency rows
--                          were only reclaimed when a request happened to
--                          sweep them; a quiet weekend could hold slots for
--                          days.
--
--  Rollback: database/rollbacks/11_rollback.sql
-- =============================================================================

-- ─────────────────────────────────────────────
--  1. AUDIT ACTOR ATTRIBUTION
-- ─────────────────────────────────────────────
-- Admin tokens carry the operator name; the shared break-glass key records
-- 'shared-key'. Nullable because every row written before this migration has
-- no actor and must stay valid.
ALTER TABLE public.audit_log
    ADD COLUMN IF NOT EXISTS actor_label VARCHAR(64);

COMMENT ON COLUMN public.audit_log.actor_label IS
    'Admin operator that issued the mutation (per-operator token name), or ''shared-key'' for the legacy shared credential.';

CREATE INDEX IF NOT EXISTS idx_audit_log_actor_created
    ON public.audit_log (actor_label, created_at DESC)
    WHERE actor_label IS NOT NULL;

-- ─────────────────────────────────────────────
--  2. DEVICE COUNT PER CATEGORY (one grouped read)
-- ─────────────────────────────────────────────
-- `security_invoker` keeps the caller's RLS context instead of the view
-- owner's. Guarded because it needs PostgreSQL 15+.
DO $$
BEGIN
    IF current_setting('server_version_num')::INTEGER >= 150000 THEN
        EXECUTE $view$
            CREATE OR REPLACE VIEW public.vw_category_device_counts
            WITH (security_invoker = true) AS
            SELECT dc.category_id,
                   COUNT(*)::INTEGER AS device_count
              FROM public.device_categories dc
              JOIN public.devices d
                ON d.id = dc.device_id
               AND d.is_active
             GROUP BY dc.category_id
        $view$;
    ELSE
        EXECUTE $view$
            CREATE OR REPLACE VIEW public.vw_category_device_counts AS
            SELECT dc.category_id,
                   COUNT(*)::INTEGER AS device_count
              FROM public.device_categories dc
              JOIN public.devices d
                ON d.id = dc.device_id
               AND d.is_active
             GROUP BY dc.category_id
        $view$;
    END IF;
END $$;

COMMENT ON VIEW public.vw_category_device_counts IS
    'Active device count per category, for the home tiles and the admin dashboard.';

-- The grouped read is only fast with the join covered in both directions.
CREATE INDEX IF NOT EXISTS idx_device_categories_device
    ON public.device_categories (device_id, category_id);

CREATE INDEX IF NOT EXISTS idx_devices_active_id
    ON public.devices (id)
    WHERE is_active;

-- ─────────────────────────────────────────────
--  2b. DEVICE COUNT PER BRAND (one grouped read)
-- ─────────────────────────────────────────────
-- The admin brand list counted with one query per brand. Counts every device
-- of the brand, active or not, which is what the console wants: a brand that
-- still holds deactivated devices must not look empty.
DO $$
BEGIN
    IF current_setting('server_version_num')::INTEGER >= 150000 THEN
        EXECUTE $view$
            CREATE OR REPLACE VIEW public.vw_brand_device_counts
            WITH (security_invoker = true) AS
            SELECT brand_id,
                   COUNT(*)::INTEGER AS device_count
              FROM public.devices
             WHERE brand_id IS NOT NULL
             GROUP BY brand_id
        $view$;
    ELSE
        EXECUTE $view$
            CREATE OR REPLACE VIEW public.vw_brand_device_counts AS
            SELECT brand_id,
                   COUNT(*)::INTEGER AS device_count
              FROM public.devices
             WHERE brand_id IS NOT NULL
             GROUP BY brand_id
        $view$;
    END IF;
END $$;

COMMENT ON VIEW public.vw_brand_device_counts IS
    'Device count per brand, for the admin brand list. Counts deactivated devices too.';

-- ─────────────────────────────────────────────
--  3. fn_reviews_summary(uuid) → count, average, distribution
-- ─────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.fn_reviews_summary(p_device_id UUID)
RETURNS JSONB
LANGUAGE sql
STABLE
AS $$
    SELECT jsonb_build_object(
        'count', COUNT(*),
        'average_rating', ROUND(AVG(r.rating)::NUMERIC, 2),
        'distribution', jsonb_build_object(
            '1', COUNT(*) FILTER (WHERE r.rating = 1),
            '2', COUNT(*) FILTER (WHERE r.rating = 2),
            '3', COUNT(*) FILTER (WHERE r.rating = 3),
            '4', COUNT(*) FILTER (WHERE r.rating = 4),
            '5', COUNT(*) FILTER (WHERE r.rating = 5)
        )
    )
      FROM public.reviews r
     WHERE r.device_id = p_device_id
       AND r.is_approved
$$;

COMMENT ON FUNCTION public.fn_reviews_summary(UUID) IS
    'Approved-review count, average and 1-5 star distribution for one device.';

-- Partial index: the aggregate only ever looks at approved rows.
CREATE INDEX IF NOT EXISTS idx_reviews_device_approved
    ON public.reviews (device_id, rating)
    WHERE is_approved;

-- ─────────────────────────────────────────────
--  4. fn_admin_stats() → every dashboard number in one round trip
-- ─────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.fn_admin_stats()
RETURNS JSONB
LANGUAGE sql
STABLE
AS $$
    SELECT jsonb_build_object(
        'counts', jsonb_build_object(
            'brands',                  (SELECT COUNT(*) FROM public.brands),
            'devices',                 (SELECT COUNT(*) FROM public.devices),
            'device_specs',            (SELECT COUNT(*) FROM public.device_specs),
            'device_scores',           (SELECT COUNT(*) FROM public.device_scores),
            'device_pros_cons',        (SELECT COUNT(*) FROM public.device_pros_cons),
            'device_features',         (SELECT COUNT(*) FROM public.device_features),
            'device_ussd_codes',       (SELECT COUNT(*) FROM public.device_ussd_codes),
            'categories',              (SELECT COUNT(*) FROM public.categories),
            'device_categories',       (SELECT COUNT(*) FROM public.device_categories),
            'users',                   (SELECT COUNT(*) FROM public.users),
            'user_profiles',           (SELECT COUNT(*) FROM public.user_profiles),
            'user_phone_history',      (SELECT COUNT(*) FROM public.user_phone_history),
            'reviews',                 (SELECT COUNT(*) FROM public.reviews),
            'recommendations',         (SELECT COUNT(*) FROM public.recommendations),
            'recommendation_rules',    (SELECT COUNT(*) FROM public.recommendation_rules),
            'price_alerts',            (SELECT COUNT(*) FROM public.price_alerts),
            'comparison_sessions',     (SELECT COUNT(*) FROM public.comparison_sessions),
            'shopkeeper_cards',        (SELECT COUNT(*) FROM public.shopkeeper_cards),
            'device_embeddings',       (SELECT COUNT(*) FROM public.device_embeddings),
            'rag_knowledge_chunks',    (SELECT COUNT(*) FROM public.rag_knowledge_chunks),
            'user_query_embeddings',   (SELECT COUNT(*) FROM public.user_query_embeddings),
            'ai_chat_sessions',        (SELECT COUNT(*) FROM public.ai_chat_sessions),
            'ai_chat_messages',        (SELECT COUNT(*) FROM public.ai_chat_messages),
            'audit_log',               (SELECT COUNT(*) FROM public.audit_log)
        ),
        'catalog', jsonb_build_object(
            'active_devices',   (SELECT COUNT(*) FROM public.devices WHERE is_active),
            'featured_devices', (SELECT COUNT(*) FROM public.devices WHERE is_featured),
            'categories', COALESCE(
                (
                    SELECT jsonb_agg(
                               jsonb_build_object(
                                   'id',           c.id,
                                   'name',         c.name,
                                   'slug',         c.slug,
                                   'device_count', COALESCE(v.device_count, 0)
                               )
                               ORDER BY c.display_order, c.name
                           )
                      FROM public.categories c
                      LEFT JOIN public.vw_category_device_counts v
                             ON v.category_id = c.id
                ),
                '[]'::JSONB
            )
        )
    )
$$;

COMMENT ON FUNCTION public.fn_admin_stats() IS
    'Row counts and catalog health for GET /admin/stats, computed in one statement.';

-- ─────────────────────────────────────────────
--  5. VECTOR SEARCH — use the HNSW indexes
-- ─────────────────────────────────────────────
-- The embedding travels as text ('[0.1,0.2,...]') because PostgREST cannot
-- serialise a `vector` parameter in a JSON body; the cast happens here.
CREATE OR REPLACE FUNCTION public.fn_match_device_embeddings(
    p_embedding      TEXT,
    p_limit          INTEGER DEFAULT 20,
    p_min_similarity DOUBLE PRECISION DEFAULT 0.0
)
RETURNS TABLE (device_id UUID, similarity DOUBLE PRECISION)
LANGUAGE sql
STABLE
AS $$
    SELECT de.device_id,
           1 - (de.embedding <=> p_embedding::VECTOR) AS similarity
      FROM public.device_embeddings de
      JOIN public.devices d
        ON d.id = de.device_id
       AND d.is_active
     WHERE 1 - (de.embedding <=> p_embedding::VECTOR) >= COALESCE(p_min_similarity, 0.0)
     ORDER BY de.embedding <=> p_embedding::VECTOR
     LIMIT GREATEST(LEAST(COALESCE(p_limit, 20), 100), 1)
$$;

COMMENT ON FUNCTION public.fn_match_device_embeddings(TEXT, INTEGER, DOUBLE PRECISION) IS
    'Cosine-nearest active devices for a query embedding, ordered by similarity (HNSW).';

CREATE OR REPLACE FUNCTION public.fn_match_knowledge_chunks(
    p_embedding      TEXT,
    p_limit          INTEGER DEFAULT 6,
    p_min_similarity DOUBLE PRECISION DEFAULT 0.2
)
RETURNS TABLE (
    id          UUID,
    source_type VARCHAR(30),
    source_id   UUID,
    chunk_text  TEXT,
    metadata    JSONB,
    similarity  DOUBLE PRECISION
)
LANGUAGE sql
STABLE
AS $$
    SELECT k.id,
           k.source_type,
           k.source_id,
           k.chunk_text,
           k.metadata,
           1 - (k.embedding <=> p_embedding::VECTOR) AS similarity
      FROM public.rag_knowledge_chunks k
     WHERE 1 - (k.embedding <=> p_embedding::VECTOR) >= COALESCE(p_min_similarity, 0.0)
     ORDER BY k.embedding <=> p_embedding::VECTOR
     LIMIT GREATEST(LEAST(COALESCE(p_limit, 6), 50), 1)
$$;

COMMENT ON FUNCTION public.fn_match_knowledge_chunks(TEXT, INTEGER, DOUBLE PRECISION) IS
    'Cosine-nearest knowledge chunks above a similarity floor, for RAG grounding.';

-- ─────────────────────────────────────────────
--  6. GRANTS
-- ─────────────────────────────────────────────
-- The API connects as service_role. `anon`/`authenticated` are deliberately
-- not granted the view or the aggregates: nothing in the SPA reads them
-- directly, and a view without `security_invoker` would widen access.
REVOKE ALL ON FUNCTION public.fn_admin_stats() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.fn_reviews_summary(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.fn_match_device_embeddings(TEXT, INTEGER, DOUBLE PRECISION) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.fn_match_knowledge_chunks(TEXT, INTEGER, DOUBLE PRECISION) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.fn_admin_stats() TO service_role;
GRANT EXECUTE ON FUNCTION public.fn_reviews_summary(UUID) TO service_role;
GRANT EXECUTE ON FUNCTION public.fn_match_device_embeddings(TEXT, INTEGER, DOUBLE PRECISION) TO service_role;
GRANT EXECUTE ON FUNCTION public.fn_match_knowledge_chunks(TEXT, INTEGER, DOUBLE PRECISION) TO service_role;
GRANT SELECT ON public.vw_category_device_counts TO service_role;
GRANT SELECT ON public.vw_brand_device_counts TO service_role;

-- ─────────────────────────────────────────────
--  7. RECURRING SWEEP (pg_cron, optional)
-- ─────────────────────────────────────────────
-- Concurrency holds and idempotency rows already expire logically; this just
-- reclaims the rows so a quiet weekend cannot pin slots. Skipped silently when
-- the extension is not installed (local Supabase, plain PostgreSQL).
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
        -- `cron.schedule` replaces a job with the same name, so re-running this
        -- migration is idempotent.
        IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'rmdu-sweep-concurrency') THEN
            PERFORM cron.unschedule('rmdu-sweep-concurrency');
        END IF;
        PERFORM cron.schedule(
            'rmdu-sweep-concurrency',
            '*/5 * * * *',
            $cron$SELECT public.fn_sweep_concurrency_state(500, 24)$cron$
        );
    ELSE
        RAISE NOTICE 'pg_cron not installed; fn_sweep_concurrency_state must be called by the API';
    END IF;
EXCEPTION
    WHEN undefined_table OR insufficient_privilege THEN
        RAISE NOTICE 'pg_cron present but not usable for this role; sweep stays API-driven';
END $$;

-- ─────────────────────────────────────────────
--  8. VERIFICATION
-- ─────────────────────────────────────────────
-- SELECT * FROM public.fn_reviews_summary('00000000-0000-0000-0000-000000000000');
-- SELECT jsonb_pretty(public.fn_admin_stats());
-- SELECT * FROM public.vw_category_device_counts ORDER BY device_count DESC LIMIT 5;
-- SELECT * FROM cron.job WHERE jobname = 'rmdu-sweep-concurrency';
