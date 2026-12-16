-- =============================================================================
--  MIGRATION 13 — MEDIA STORAGE BUCKET
-- =============================================================================
--  Applied after 12_shared_rate_limit_store.sql. Adds no catalogue rows.
--
--  Why: the admin panel had only "paste an image URL" fields. With this bucket
--  an operator uploads a phone photo (or a section video) straight from the
--  admin panel:
--
--    1. Admin panel  → POST /api/v1/admin/media/upload-url   (backend checks
--       type and size, mints a one-time signed upload URL with the service role)
--    2. Admin panel  → PUT  <signed url>                       (file goes directly
--       to Supabase Storage; it never passes through the API)
--    3. The returned public URL is saved in devices.image_url / gallery_urls, or
--       in a site_settings `media` value.
--
--  Security:
--    * The bucket is PUBLIC for reading (product photos are public content).
--    * There is NO insert/update/delete policy for anon or authenticated users:
--      only the backend's service role can create upload URLs, and only for an
--      admin request.
--    * Storage enforces the size limit and the MIME allowlist below a second
--      time, so a signed URL cannot be used to store anything else.
-- =============================================================================

BEGIN;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'media',
    'media',
    TRUE,
    52428800,  -- 50 MB: the largest allowed file (videos); images are capped at 8 MB by the API
    ARRAY[
        'image/jpeg', 'image/png', 'image/webp', 'image/avif',
        'video/mp4', 'video/webm'
    ]
)
ON CONFLICT (id) DO UPDATE
    SET public             = EXCLUDED.public,
        file_size_limit    = EXCLUDED.file_size_limit,
        allowed_mime_types = EXCLUDED.allowed_mime_types;

COMMIT;

-- =============================================================================
-- VERIFICATION
--   SELECT id, public, file_size_limit, allowed_mime_types FROM storage.buckets WHERE id = 'media';
-- END OF MIGRATION 13
-- =============================================================================
