ALTER TABLE public.posts
  ADD COLUMN IF NOT EXISTS file_url text,
  ADD COLUMN IF NOT EXISTS file_name text CHECK (file_name IS NULL OR char_length(file_name) <= 255),
  ADD COLUMN IF NOT EXISTS file_size bigint CHECK (file_size IS NULL OR (file_size >= 0 AND file_size <= 5368709120));
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('post-files', 'post-files', true, 5368709120, NULL)
ON CONFLICT (id) DO UPDATE SET public = true, file_size_limit = 5368709120, allowed_mime_types = NULL;
DROP POLICY IF EXISTS "Users can upload post files to own folder" ON storage.objects;
CREATE POLICY "Users can upload post files to own folder" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'post-files' AND (storage.foldername(name))[1] = (SELECT auth.uid()::text));
DROP POLICY IF EXISTS "Users can read own post files" ON storage.objects;
CREATE POLICY "Users can read own post files" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'post-files' AND (storage.foldername(name))[1] = (SELECT auth.uid()::text));
DROP POLICY IF EXISTS "Users can delete own post files" ON storage.objects;
CREATE POLICY "Users can delete own post files" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'post-files' AND (storage.foldername(name))[1] = (SELECT auth.uid()::text));
