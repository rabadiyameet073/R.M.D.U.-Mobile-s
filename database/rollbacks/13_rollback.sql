-- Rollback for 13_media_storage_bucket.sql.
-- Storage refuses to delete a bucket that still holds files: empty it first
-- (Supabase dashboard → Storage → media → select all → delete), then run this.
BEGIN;
DELETE FROM storage.buckets WHERE id = 'media';
COMMIT;
