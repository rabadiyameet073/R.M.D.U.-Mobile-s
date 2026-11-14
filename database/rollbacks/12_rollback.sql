-- =============================================================================
-- RMDU MOBILES — ROLLBACK SCRIPT 12
-- Target : Reverts 12_shared_rate_limit_store.sql.
--
-- WARNING : Dropping the store while more than one worker is running makes the
--           API fall back to per-worker counters (the pre-migration-12 shape).
--           Set RATE_LIMIT_STORE=memory and run a single worker first, or keep
--           the table and only drop the functions.
--
-- SAFE     : No customer data lives here. The table only holds request
--            counters, and every row in it is disposable by design.
-- =============================================================================
SET lock_timeout = '3s';

BEGIN;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
        IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'rmdu-sweep-rate-limits') THEN
            PERFORM cron.unschedule('rmdu-sweep-rate-limits');
        END IF;
    END IF;
EXCEPTION
    WHEN undefined_table OR insufficient_privilege THEN
        RAISE NOTICE 'pg_cron not usable for this role; nothing to unschedule';
END $$;

DROP FUNCTION IF EXISTS public.fn_rate_limit_clear(TEXT);
DROP FUNCTION IF EXISTS public.fn_rate_limit_peek(TEXT, INTEGER);
DROP FUNCTION IF EXISTS public.fn_rate_limit_hit(TEXT, INTEGER, INTEGER);

DROP TABLE IF EXISTS public.rate_limit_counters;

NOTIFY pgrst, 'reload schema';

COMMIT;

-- =============================================================================
-- END OF ROLLBACK 12
-- =============================================================================
