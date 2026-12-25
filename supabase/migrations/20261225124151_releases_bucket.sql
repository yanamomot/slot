-- New APKs and version.json for updates outside Google Play (specification: updates). The bucket is
-- private: only a user listed in app_users reads it, and only with a signed-in session. Nobody writes
-- from the phone; a release is uploaded by the developer with the service key, outside the app.
-- 50 MB is the free plan's limit for one file; the APK is built for arm64-v8a only to stay under it.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('releases', 'releases', false, 52428800,
        array['application/vnd.android.package-archive', 'application/json']);

create policy "listed users read releases" on storage.objects for select to authenticated
  using (
    bucket_id = 'releases'
    and (select exists (select 1 from public.app_users u where u.user_id = (select auth.uid())))
  );
