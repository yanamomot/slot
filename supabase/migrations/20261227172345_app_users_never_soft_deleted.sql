-- Access is closed by deleting the app_users row (and signing the sessions out), never by marking it
-- deleted: no policy reads the flag, so a marked row would keep a lost phone's full access. The check
-- makes that mistake fail at once instead of passing silently.
alter table public.app_users add constraint app_users_never_soft_deleted check (not deleted);
