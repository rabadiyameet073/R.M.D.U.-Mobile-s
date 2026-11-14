-- =============================================================================
--  MIGRATION 12 — SHARED RATE-LIMIT COUNTERS
-- =============================================================================
--  Applied after 11_aggregate_rpcs_and_vector_search.sql.
--
--  Why this exists (audit finding S4):
--
--  Request budgets used to live in a module-level dict, so a deployment running
--  N uvicorn workers granted roughly N times every configured allowance, and the
--  admin brute-force lockout was per worker as well. The limiter is still not a
--  correctness control — one review per user-device is a UNIQUE constraint, one
--  holder per slot is a partial unique index — but a budget that multiplies with
--  the worker count is not a budget.
--
--  This migration adds the smallest shared store the project already has: a
--  Postgres table plus three `SECURITY DEFINER` functions that do the read and
--  the increment in one statement, so two workers cannot both read `hits = 9`
--  before either writes. There is no Redis in this stack and adding one would
--  add a dependency, a failure mode and a monthly bill for a counter.
--
--  Backend contract (core/ratelimit.py):
--
--    fn_rate_limit_hit(bucket, limit, window_seconds) -> (allowed, retry_after, hits)
--    fn_rate_limit_peek(bucket, limit)                -> retry_after
--    fn_rate_limit_clear(bucket)                      -> void
--
--  The API probes for `public.rate_limit_counters` on a TTL and falls back to the
--  in-process counters when this file has not been applied, so a deployment that
--  runs one worker needs nothing from this migration and one that runs several
--  refuses to start until RATE_LIMIT_STORE=postgres is set (core/config.py).
--
--  Rollback: database/rollbacks/12_rollback.sql
-- =============================================================================

SET lock_timeout = '3s';

BEGIN;

-- ─────────────────────────────────────────────
--  1. COUNTER TABLE
-- ─────────────────────────────────────────────
-- One row per bucket, not one row per hit: a fixed window keeps a single
-- integer, so the table stays the size of the number of distinct callers
-- rather than the number of requests.
CREATE TABLE IF NOT EXISTS public.rate_limit_counters (
    bucket          TEXT        PRIMARY KEY,
    hits            INTEGER     NOT NULL DEFAULT 0,
    window_started  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at      TIMESTAMPTZ NOT NULL,
    CONSTRAINT rate_limit_bucket_length CHECK (char_length(bucket) BETWEEN 1 AND 200),
    CONSTRAINT rate_limit_hits_non_negative CHECK (hits >= 0)
);

COMMENT ON TABLE public.rate_limit_counters IS
    'Fixed-window request budgets shared by every API worker. Written only by fn_rate_limit_hit/peek/clear.';

-- Expired rows are invisible to the functions; the index exists so the sweep
-- can find them without reading the whole table.
CREATE INDEX IF NOT EXISTS idx_rate_limit_counters_expires
    ON public.rate_limit_counters (expires_at);

-- RLS with no policy: anon and authenticated see nothing even if a grant
-- drifts back. service_role bypasses RLS, which is the only caller that needs it.
ALTER TABLE public.rate_limit_counters ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.rate_limit_counters FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.rate_limit_counters TO service_role;

-- ─────────────────────────────────────────────
--  2. ATOMIC INCREMENT
-- ─────────────────────────────────────────────
-- The whole decision is one INSERT ... ON CONFLICT DO UPDATE, so the row lock
-- serialises concurrent workers. `clock_timestamp()` (not `now()`) because
-- `now()` is frozen at transaction start and the window has to slide with the
-- wall clock.
CREATE OR REPLACE FUNCTION public.fn_rate_limit_hit(
    p_bucket          TEXT,
    p_limit           INTEGER,
    p_window_seconds  INTEGER
)
RETURNS TABLE (allowed BOOLEAN, retry_after INTEGER, hits INTEGER)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_now    TIMESTAMPTZ := clock_timestamp();
    v_hits   INTEGER;
    v_reset  TIMESTAMPTZ;
    v_window INTERVAL := make_interval(secs => GREATEST(p_window_seconds, 1));
BEGIN
    IF p_limit <= 0 THEN
        -- A disabled budget allows everything and writes nothing.
        allowed := TRUE;
        retry_after := 0;
        hits := 0;
        RETURN NEXT;
        RETURN;
    END IF;

    INSERT INTO public.rate_limit_counters AS c (bucket, hits, window_started, expires_at)
    VALUES (p_bucket, 1, v_now, v_now + v_window)
    ON CONFLICT (bucket) DO UPDATE
       SET hits           = CASE WHEN c.expires_at <= v_now THEN 1 ELSE c.hits + 1 END,
           window_started = CASE WHEN c.expires_at <= v_now THEN v_now ELSE c.window_started END,
           expires_at     = CASE WHEN c.expires_at <= v_now THEN v_now + v_window ELSE c.expires_at END
    RETURNING c.hits, c.expires_at INTO v_hits, v_reset;

    allowed := v_hits <= p_limit;
    retry_after := CASE
                       WHEN v_hits <= p_limit THEN 0
                       ELSE GREATEST(1, CEIL(EXTRACT(EPOCH FROM (v_reset - v_now)))::INTEGER)
                   END;
    hits := v_hits;
    RETURN NEXT;
END;
$$;

COMMENT ON FUNCTION public.fn_rate_limit_hit(TEXT, INTEGER, INTEGER) IS
    'Consume one unit of a fixed-window budget; returns whether the caller is still inside it.';

-- ─────────────────────────────────────────────
--  3. READ-ONLY PEEK (for the admin lockout gate)
-- ─────────────────────────────────────────────
-- The lockout gate is re-checked on every attempt and must not shorten the
-- window, so it needs a query that never increments.
CREATE OR REPLACE FUNCTION public.fn_rate_limit_peek(
    p_bucket TEXT,
    p_limit  INTEGER
)
RETURNS INTEGER
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
    SELECT COALESCE(
               (SELECT CASE
                           WHEN c.hits >= p_limit
                           THEN GREATEST(1, CEIL(EXTRACT(EPOCH FROM (c.expires_at - clock_timestamp())))::INTEGER)
                           ELSE 0
                       END
                  FROM public.rate_limit_counters c
                 WHERE c.bucket = p_bucket
                   AND c.expires_at > clock_timestamp()),
               0);
$$;

COMMENT ON FUNCTION public.fn_rate_limit_peek(TEXT, INTEGER) IS
    'Seconds until a spent budget resets, or 0. Never increments.';

-- ─────────────────────────────────────────────
--  4. CLEAR (a successful login forgets the failure count)
-- ─────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.fn_rate_limit_clear(p_bucket TEXT)
RETURNS VOID
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
    DELETE FROM public.rate_limit_counters WHERE bucket = p_bucket;
$$;

COMMENT ON FUNCTION public.fn_rate_limit_clear(TEXT) IS
    'Forgot one bucket, e.g. after the credential it was counting succeeded.';

-- ─────────────────────────────────────────────
--  5. EXECUTE GRANTS
-- ─────────────────────────────────────────────
-- PostgreSQL grants EXECUTE to PUBLIC on every new function. Left alone, an
-- anonymous caller could spend another caller's bucket, so the grant is
-- withdrawn from PUBLIC and handed to the service tier only.
REVOKE ALL ON FUNCTION public.fn_rate_limit_hit(TEXT, INTEGER, INTEGER) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.fn_rate_limit_peek(TEXT, INTEGER) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.fn_rate_limit_clear(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.fn_rate_limit_hit(TEXT, INTEGER, INTEGER) FROM anon, authenticated;
REVOKE ALL ON FUNCTION public.fn_rate_limit_peek(TEXT, INTEGER) FROM anon, authenticated;
REVOKE ALL ON FUNCTION public.fn_rate_limit_clear(TEXT) FROM anon, authenticated;

GRANT EXECUTE ON FUNCTION public.fn_rate_limit_hit(TEXT, INTEGER, INTEGER) TO service_role;
GRANT EXECUTE ON FUNCTION public.fn_rate_limit_peek(TEXT, INTEGER) TO service_role;
GRANT EXECUTE ON FUNCTION public.fn_rate_limit_clear(TEXT) TO service_role;

-- ─────────────────────────────────────────────
--  6. RECURRING SWEEP (pg_cron, optional)
-- ─────────────────────────────────────────────
-- Only expired rows are collected, and only after an hour of grace so a window
-- that is about to be read is never deleted out from under a request.
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
        IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'rmdu-sweep-rate-limits') THEN
            PERFORM cron.unschedule('rmdu-sweep-rate-limits');
        END IF;
        PERFORM cron.schedule(
            'rmdu-sweep-rate-limits',
            '*/15 * * * *',
            $cron$DELETE FROM public.rate_limit_counters WHERE expires_at < NOW() - INTERVAL '1 hour'$cron$
        );
    ELSE
        RAISE NOTICE 'pg_cron not installed; rate_limit_counters keeps expired rows until it is';
    END IF;
EXCEPTION
    WHEN undefined_table OR insufficient_privilege THEN
        RAISE NOTICE 'pg_cron present but not usable for this role; rate-limit rows are kept';
END $$;

NOTIFY pgrst, 'reload schema';

COMMIT;

-- =============================================================================
-- VERIFICATION (run manually after applying)
--   -- First call inside a fresh window: allowed, one hit.
--   SELECT * FROM public.fn_rate_limit_hit('verify|bucket', 2, 60);
--   -- Second: still allowed, two hits.
--   SELECT * FROM public.fn_rate_limit_hit('verify|bucket', 2, 60);
--   -- Third: refused with a retry_after under 60.
--   SELECT * FROM public.fn_rate_limit_hit('verify|bucket', 2, 60);
--   -- Peek does not increment, so it returns the same answer twice.
--   SELECT public.fn_rate_limit_peek('verify|bucket', 2);
--   SELECT public.fn_rate_limit_clear('verify|bucket');
--   -- Anonymous callers must not be able to spend someone else's bucket:
--   --   set role anon; select * from public.fn_rate_limit_hit('x', 1, 60);
--   --   expected: permission denied for function fn_rate_limit_hit
-- =============================================================================
