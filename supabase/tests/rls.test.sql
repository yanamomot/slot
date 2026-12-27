-- Who may read and write the cloud (docs: reliability, K1; stage 9.2). pgTAP, in one transaction that
-- is rolled back: run it on the test project only (`npx supabase test db` against a local stack, or the
-- whole file through the SQL editor / MCP of slot-test). It adds one listed user and one room of its
-- own and takes nothing away.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(18);

-- Two accounts: one in app_users, one signed in with Google but not listed.
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000a1', 'listed@example.com'),
  ('00000000-0000-4000-8000-0000000000b2', 'stranger@example.com');
insert into public.app_users (user_id) values ('00000000-0000-4000-8000-0000000000a1');
insert into public.rooms (id, name, color) values ('00000000-0000-4000-8000-00000000c001', 'Тест', 'blue');

-- The stranger: signed in, not listed.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000b2","role":"authenticated"}', true);

select is_empty('select 1 from public.rooms', 'a stranger reads no rooms');
select is_empty('select 1 from public.patients', 'a stranger reads no patients');
select is_empty('select 1 from public.appointments', 'a stranger reads no visits');
select is_empty('select 1 from public.settings', 'a stranger reads no settings');
select is_empty('select 1 from public.app_users', 'a stranger reads no app user');
select throws_ok(
  $$ insert into public.rooms (id, name, color) values ('00000000-0000-4000-8000-00000000c002', 'Чужий', 'blue') $$,
  '42501', null, 'a stranger cannot add a room'
);
select is_empty(
  $$ update public.rooms set name = 'Зламано' where id = '00000000-0000-4000-8000-00000000c001' returning 1 $$,
  'a stranger changes no room'
);

-- The listed user.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1","role":"authenticated"}', true);

select isnt_empty('select 1 from public.rooms', 'a listed user reads the rooms');
select results_eq('select count(*)::int from public.app_users', 'values (1)', 'a listed user reads only their own row');
select lives_ok(
  $$ insert into public.rooms (id, name, color) values ('00000000-0000-4000-8000-00000000c003', 'Новий', 'teal') $$,
  'a listed user adds a room'
);
select throws_ok(
  $$ delete from public.rooms where id = '00000000-0000-4000-8000-00000000c001' $$,
  '42501', null, 'nobody deletes a row: removals are marked'
);
select throws_ok(
  $$ insert into public.app_users (user_id) values ('00000000-0000-4000-8000-0000000000b2') $$,
  '42501', null, 'a listed user cannot let anyone in'
);
select throws_ok(
  $$ update public.settings set value = '1' where key = 'retention_months' $$,
  '42501', null, 'a listed user cannot change the retention'
);

-- The phone cannot set the stamps: the trigger does.
select lives_ok(
  $$ update public.rooms set name = 'Тест 2', version = 1, updated_at = '2000-01-01' where id = '00000000-0000-4000-8000-00000000c001' $$,
  'a listed user changes a room'
);
select ok(
  (select version > 1 and updated_at > '2000-01-02' from public.rooms where id = '00000000-0000-4000-8000-00000000c001'),
  'the server sets version and updated_at'
);

-- No sign-in at all.
reset role;
set local role anon;
select throws_ok('select 1 from public.rooms', '42501', null, 'anon reads nothing');
select throws_ok(
  $$ insert into public.rooms (id, name, color) values ('00000000-0000-4000-8000-00000000c004', 'Анонім', 'blue') $$,
  '42501', null, 'anon writes nothing'
);

-- Access is closed by deleting the row: marking it deleted would leave the policies open.
reset role;
select throws_ok(
  $$ update public.app_users set deleted = true where user_id = '00000000-0000-4000-8000-0000000000a1' $$,
  '23514', null, 'an app user cannot be marked deleted, only removed'
);

select * from finish();
rollback;
