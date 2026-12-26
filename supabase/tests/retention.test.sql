-- The nightly retention (docs: data rules; stage 9.7). pgTAP, in one transaction that is rolled back:
-- run it on the test project only (`npx supabase test db` against a local stack, or the whole file
-- through the SQL editor / MCP of slot-test). Rows of its own get old stamps with the stamp trigger off.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(14);

-- Old stamps: the stamp trigger would set updated_at to now.
set local session_replication_role = replica;
insert into public.rooms (id, name, color) values ('00000000-0000-4000-8000-0000000d0001', 'Тест', 'blue');
insert into public.services (id, room_id, name, duration_min, price_kop, deleted, updated_at) values
  ('00000000-0000-4000-8000-0000000d0101', '00000000-0000-4000-8000-0000000d0001', 'Жива', 30, 0, false, now()),
  ('00000000-0000-4000-8000-0000000d0102', '00000000-0000-4000-8000-0000000d0001', 'Слід', 30, 0, true,
   now() - interval '40 days');
insert into public.patients (id, name, phone_e164, deleted, updated_at) values
  ('00000000-0000-4000-8000-0000000d0201', 'Давня', '+380500000001', false, now() - interval '1 year'),
  ('00000000-0000-4000-8000-0000000d0202', 'Щойно записана', '+380500000002', false, now()),
  ('00000000-0000-4000-8000-0000000d0203', 'З давнім записом', '+380500000003', false, now() - interval '1 year'),
  ('00000000-0000-4000-8000-0000000d0204', 'З майбутнім записом', '+380500000004', false, now() - interval '1 year');
insert into public.appointments
  (id, patient_id, service_id, room_id, starts_at, duration_min, price_kop, status, deleted, updated_at) values
  ('00000000-0000-4000-8000-0000000d0301', '00000000-0000-4000-8000-0000000d0203',
   '00000000-0000-4000-8000-0000000d0101', '00000000-0000-4000-8000-0000000d0001',
   now() - interval '1 year', 30, 0, 'cancelled', false, now() - interval '1 year'),
  ('00000000-0000-4000-8000-0000000d0302', '00000000-0000-4000-8000-0000000d0204',
   '00000000-0000-4000-8000-0000000d0102', '00000000-0000-4000-8000-0000000d0001',
   now() + interval '1 year', 30, 0, 'active', false, now() - interval '1 year'),
  ('00000000-0000-4000-8000-0000000d0303', '00000000-0000-4000-8000-0000000d0204',
   '00000000-0000-4000-8000-0000000d0101', '00000000-0000-4000-8000-0000000d0001',
   now() + interval '1 year', 30, 0, 'active', true, now() - interval '40 days');
insert into public.closures (id, room_id, date_from, date_to) values
  ('00000000-0000-4000-8000-0000000d0401', null, current_date - 400, current_date - 399),
  ('00000000-0000-4000-8000-0000000d0402', null, current_date + 10, current_date + 11);
insert into public.services (id, room_id, name, duration_min, price_kop, deleted, updated_at) values
  ('00000000-0000-4000-8000-0000000d0103', '00000000-0000-4000-8000-0000000d0001', 'Слід з доповненням', 30, 0, true,
   now() - interval '40 days');
insert into public.service_addons (id, service_id, name, deleted, updated_at) values
  ('00000000-0000-4000-8000-0000000d0501', '00000000-0000-4000-8000-0000000d0101', 'Слід', true,
   now() - interval '40 days'),
  ('00000000-0000-4000-8000-0000000d0502', '00000000-0000-4000-8000-0000000d0103', 'Живе', false, now());
set local session_replication_role = origin;

select lives_ok('select private.apply_retention()', 'the retention runs');

select is_empty($$ select 1 from public.appointments where id = '00000000-0000-4000-8000-0000000d0301' $$,
  'a past visit older than the window goes, a cancelled one too');
select isnt_empty($$ select 1 from public.appointments where id = '00000000-0000-4000-8000-0000000d0302' $$,
  'a future visit stays');
select is_empty($$ select 1 from public.appointments where id = '00000000-0000-4000-8000-0000000d0303' $$,
  'a trace of deletion older than 30 days goes');
select is_empty($$ select 1 from public.patients where id = '00000000-0000-4000-8000-0000000d0201' $$,
  'a person with no visit, unchanged for longer than the window, goes');
select is_empty($$ select 1 from public.patients where id = '00000000-0000-4000-8000-0000000d0203' $$,
  'a person whose last visit just went goes too');
select isnt_empty($$ select 1 from public.patients where id = '00000000-0000-4000-8000-0000000d0202' $$,
  'a person just booked stays');
select isnt_empty($$ select 1 from public.patients where id = '00000000-0000-4000-8000-0000000d0204' $$,
  'a person with a future visit stays');
select isnt_empty($$ select 1 from public.services where id = '00000000-0000-4000-8000-0000000d0102' $$,
  'a trace of a service a visit still points to stays');
select is_empty($$ select 1 from public.service_addons where id = '00000000-0000-4000-8000-0000000d0501' $$,
  'a trace of an add-on older than 30 days goes');
select isnt_empty($$ select 1 from public.services where id = '00000000-0000-4000-8000-0000000d0103' $$,
  'a trace of a service an add-on still points to stays');
select is_empty($$ select 1 from public.closures where id = '00000000-0000-4000-8000-0000000d0401' $$,
  'a closure that ended before the window goes');
select isnt_empty($$ select 1 from public.closures where id = '00000000-0000-4000-8000-0000000d0402' $$,
  'a coming closure stays');
select ok((select (deleted ->> 'appointments')::int >= 2 from private.retention_runs order by id desc limit 1),
  'the run is logged with what went');

select * from finish();
rollback;
