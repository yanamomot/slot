-- What the cloud refuses because a phone could not read it (20261227021845_cloud_constraints.sql,
-- 20261228094043_addon_values.sql), and that nobody hard-deletes a row, on today's tables and on a table
-- made later (20261228094044_no_default_delete.sql). pgTAP, in one transaction that is rolled back: run it
-- on the test project only (`npx supabase test db` against a local stack, or the whole file through the
-- SQL editor / MCP of slot-test), as postgres.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(26);

insert into public.rooms (id, name, color) values ('00000000-0000-4000-8000-0000000f0001', 'Тест', 'blue');
insert into public.services (id, room_id, name, duration_min, price_kop) values
  ('00000000-0000-4000-8000-0000000f0101', '00000000-0000-4000-8000-0000000f0001', 'Тест', 30, 0);
insert into public.patients (id, name, phone_e164) values
  ('00000000-0000-4000-8000-0000000f0201', 'Тест', '+380500000009');

-- A visit of the test room with these add-ons; the last two hex digits of its id are `n`.
create function pg_temp.visit(n int, addons jsonb) returns void language sql as $$
  insert into public.appointments
    (id, patient_id, service_id, room_id, starts_at, duration_min, price_kop, status, addons)
  values (('00000000-0000-4000-8000-0000000f03' || lpad(to_hex(n), 2, '0'))::uuid,
          '00000000-0000-4000-8000-0000000f0201', '00000000-0000-4000-8000-0000000f0101',
          '00000000-0000-4000-8000-0000000f0001', now(), 30, 0, 'active', addons)
$$;

-- Closures: a whole day, or a part of one with both times; whole minutes.
select lives_ok(
  $$ insert into public.closures (id, room_id, date_from, date_to) values
     ('00000000-0000-4000-8000-0000000f0401', '00000000-0000-4000-8000-0000000f0001', '2027-01-04', '2027-01-08') $$,
  'a closure of whole days has no times'
);
select lives_ok(
  $$ insert into public.closures (id, room_id, date_from, date_to, "start", "end") values
     ('00000000-0000-4000-8000-0000000f0402', '00000000-0000-4000-8000-0000000f0001', '2027-01-11', '2027-01-11',
      '10:00', '12:00') $$,
  'a closure of a part of a day has both times'
);
select throws_ok(
  $$ insert into public.closures (id, room_id, date_from, date_to, "start") values
     ('00000000-0000-4000-8000-0000000f0403', '00000000-0000-4000-8000-0000000f0001', '2027-01-12', '2027-01-12',
      '10:00') $$,
  '23514', null, 'a closure with one time only is refused'
);
select throws_ok(
  $$ insert into public.closures (id, room_id, date_from, date_to, "start", "end") values
     ('00000000-0000-4000-8000-0000000f0404', '00000000-0000-4000-8000-0000000f0001', '2027-01-13', '2027-01-13',
      '10:00:30', '12:00') $$,
  '23514', null, 'a closure time with seconds is refused'
);

-- Hours and breaks: whole minutes.
select lives_ok(
  $$ insert into public.working_hours (id, room_id, weekday, "start", "end") values
     ('00000000-0000-4000-8000-0000000f0501', '00000000-0000-4000-8000-0000000f0001', 1, '09:00', '15:00') $$,
  'hours in whole minutes are taken'
);
select throws_ok(
  $$ insert into public.working_hours (id, room_id, weekday, "start", "end") values
     ('00000000-0000-4000-8000-0000000f0502', '00000000-0000-4000-8000-0000000f0001', 2, '09:00:15', '15:00') $$,
  '23514', null, 'hours with seconds are refused'
);
select lives_ok(
  $$ insert into public.daily_breaks (id, room_id, weekday, "start", "end") values
     ('00000000-0000-4000-8000-0000000f0601', '00000000-0000-4000-8000-0000000f0001', 1, '12:00', '12:30') $$,
  'a break in whole minutes is taken'
);
select throws_ok(
  $$ insert into public.daily_breaks (id, room_id, weekday, "start", "end") values
     ('00000000-0000-4000-8000-0000000f0602', '00000000-0000-4000-8000-0000000f0001', 2, '12:00', '12:30:45') $$,
  '23514', null, 'a break with seconds is refused'
);

-- Rooms: only the colours the app can draw.
select lives_ok(
  $$ insert into public.rooms (id, name, color) values ('00000000-0000-4000-8000-0000000f0002', 'Друга', 'teal') $$,
  'a known room colour is taken'
);
select throws_ok(
  $$ insert into public.rooms (id, name, color) values ('00000000-0000-4000-8000-0000000f0003', 'Третя', 'red') $$,
  '23514', null, 'an unknown room colour is refused'
);

-- Add-ons of a visit: the shape and the values the phone reads.
select lives_ok($$ select pg_temp.visit(1, '[]') $$, 'a visit with no add-ons is taken');
select lives_ok(
  $$ select pg_temp.visit(2, '[{"id": "a1", "name": "Біопсія", "minutes": 10, "priceKop": 50000},
                               {"id": "a2", "name": "Без хвилин", "minutes": null, "priceKop": 0}]') $$,
  'add-ons with whole minutes above 0 or none, and a price from 0 or none, are taken'
);
select throws_ok(
  $$ select pg_temp.visit(3, '[1]') $$,
  '23514', null, 'an add-on that is not an object is refused'
);
select throws_ok(
  $$ select pg_temp.visit(4, '[{"id": "a1", "name": "Х", "minutes": 10, "priceKop": 0, "note": "x"}]') $$,
  '23514', null, 'an add-on with an unknown key is refused'
);
select throws_ok(
  $$ select pg_temp.visit(5, '[{"id": "a1", "name": "Х", "minutes": 10}]') $$,
  '23514', null, 'an add-on without one of its keys is refused'
);
select throws_ok(
  $$ select pg_temp.visit(6, '[{"id": 1, "name": "Х", "minutes": 10, "priceKop": 0}]') $$,
  '23514', null, 'an add-on id that is not text is refused'
);
select throws_ok(
  $$ select pg_temp.visit(7, '[{"id": "a1", "name": "", "minutes": 10, "priceKop": 0}]') $$,
  '23514', null, 'an add-on with an empty name is refused'
);
select throws_ok(
  $$ select pg_temp.visit(8, '[{"id": "a1", "name": "Х", "minutes": "30", "priceKop": 0}]') $$,
  '23514', null, 'minutes written as text are refused'
);
select throws_ok(
  $$ select pg_temp.visit(9, '[{"id": "a1", "name": "Х", "minutes": 0, "priceKop": 0}]') $$,
  '23514', null, 'minutes of 0 are refused'
);
select throws_ok(
  $$ select pg_temp.visit(10, '[{"id": "a1", "name": "Х", "minutes": 1.5, "priceKop": 0}]') $$,
  '23514', null, 'minutes that are not whole are refused'
);
select throws_ok(
  $$ select pg_temp.visit(11, '[{"id": "a1", "name": "Х", "minutes": 10, "priceKop": -5}]') $$,
  '23514', null, 'a price below 0 is refused'
);
select throws_ok(
  $$ select pg_temp.visit(12, '[{"id": "a1", "name": "Х", "minutes": 10, "priceKop": 99.5}]') $$,
  '23514', null, 'a price that is not whole kopiykas is refused'
);

-- Nobody hard-deletes a row: removals are marked.
select is_empty(
  $$ select t from unnest(array['app_users', 'rooms', 'working_hours', 'daily_breaks', 'services',
                                'service_addons', 'patients', 'appointments', 'closures', 'settings']) as t
     where has_table_privilege('authenticated', 'public.' || t, 'DELETE') $$,
  'authenticated may delete from no table'
);
select is_empty(
  $$ select t from unnest(array['app_users', 'rooms', 'working_hours', 'daily_breaks', 'services',
                                'service_addons', 'patients', 'appointments', 'closures', 'settings']) as t
     where has_table_privilege('anon', 'public.' || t, 'SELECT') $$,
  'anon may read no table'
);

-- A table made later by postgres: the project's defaults still let the app read it, never delete from it.
create table public.pgtap_later_table (id int primary key);
select ok(has_table_privilege('authenticated', 'public.pgtap_later_table', 'SELECT'),
  'a table made later is readable by authenticated, as the defaults give (the test runs as postgres)');
select ok(not has_table_privilege('authenticated', 'public.pgtap_later_table', 'DELETE'),
  'a table made later gives authenticated no delete');

select * from finish();
rollback;
