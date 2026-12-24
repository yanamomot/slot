-- The project's default privileges give anon and authenticated TRUNCATE, REFERENCES, TRIGGER and MAINTAIN
-- on every new table. The app needs none of them, and TRUNCATE ignores RLS. Take them away, here and for
-- tables made later by postgres.
do $$
declare
  t text;
begin
  foreach t in array array['app_users', 'rooms', 'working_hours', 'daily_breaks', 'services', 'patients',
                           'appointments', 'closures', 'settings']
  loop
    execute format('revoke all on public.%I from anon', t);
    execute format('revoke truncate, references, trigger, maintain on public.%I from authenticated', t);
  end loop;
end;
$$;

alter default privileges for role postgres in schema public revoke all on tables from anon;
alter default privileges for role postgres in schema public
  revoke truncate, references, trigger, maintain on tables from authenticated;
