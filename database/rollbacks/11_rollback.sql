-- =============================================================================
-- RMDU MOBILES — ROLLBACK SCRIPT 11
-- Target : Reverts 11_aggregate_rpcs_and_vector_search.sql.
--
-- SAFE   : No customer data is touched. The API keeps working after this: every
--          capability in migration 11 is probed, and the backend falls back to
--          the previous query shape (review row scan, per-category counts,
--          in-process cosine similarity) within one CAPABILITY_PROBE_TTL_SECONDS.
--
-- KEPT   : `audit_log.actor_label` and the rows already written to it are left
--          in place — they are history, and dropping them would destroy the
--          attribution the migration was added to provide. Drop the column
--          manually if you are certain you want it gone.
-- =============================================================================
SET lock_timeout = '3s';

BEGIN;

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. RECURRING SWEEP
-- ─────────────────────────────────────────────────────────────────────────────
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
        IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'rmdu-sweep-concurrency') THEN
            PERFORM cron.unschedule('rmdu-sweep-concurrency');
        END IF;
    END IF;
EXCEPTION
    WHEN undefined_table OR insufficient_privilege THEN
        RAISE NOTICE 'pg_cron not usable here; nothing to unschedule';
END $$;

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. VECTOR SEARCH RPCS
-- ─────────────────────────────────────────────────────────────────────────────
DROP FUNCTION IF EXISTS public.fn_match_knowledge_chunks(TEXT, INTEGER, DOUBLE PRECISION);
DROP FUNCTION IF EXISTS public.fn_match_device_embeddings(TEXT, INTEGER, DOUBLE PRECISION);

-- ─────────────────────────────────────────────────────────────────────────────
-- 3. AGGREGATES
-- ─────────────────────────────────────────────────────────────────────────────
DROP FUNCTION IF EXISTS public.fn_admin_stats();
DROP FUNCTION IF EXISTS public.fn_reviews_summary(UUID);

DROP INDEX IF EXISTS public.idx_reviews_device_approved;

DROP VIEW IF EXISTS public.vw_category_device_counts;
DROP VIEW IF EXISTS public.vw_brand_device_counts;

DROP INDEX IF EXISTS public.idx_devices_active_id;
DROP INDEX IF EXISTS public.idx_device_categories_device;

-- ─────────────────────────────────────────────────────────────────────────────
-- 4. AUDIT ACTOR INDEX (the column and its data are intentionally kept)
-- ─────────────────────────────────────────────────────────────────────────────
DROP INDEX IF EXISTS public.idx_audit_log_actor_created;

COMMIT;

NOTIFY pgrst, 'reload schema';

-- =============================================================================
-- END OF ROLLBACK 11
-- =============================================================================
