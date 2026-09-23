CREATE POLICY "read app media" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id IN ('profile-photos','post-media','message-media'));

CREATE POLICY "upload own media" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id IN ('profile-photos','post-media','message-media')
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "update own media" ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id IN ('profile-photos','post-media','message-media')
    AND (storage.foldername(name))[1] = auth.uid()::text
  )
  WITH CHECK (
    bucket_id IN ('profile-photos','post-media','message-media')
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "delete own media" ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id IN ('profile-photos','post-media','message-media')
    AND ((storage.foldername(name))[1] = auth.uid()::text OR public.is_staff(auth.uid()))
  );