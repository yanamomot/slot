-- Breaks by weekday and service add-ons (design: docs/superpowers/specs/2026-12-26-breaks-addons-design.md).
-- pgTAP, in one transaction that is rolled back: run it on the test project only (`npx supabase test db`
-- against a local stack, or the whole file through the SQL editor / MCP of slot-test).
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(12);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000e00a1', 'listed@example.com'),
  ('00000000-0000-4000-8000-0000000e00b2', 'stranger@example.com');
insert into public.app_users (user_id) values ('00000000-0000-4000-8000-0000000e00a1');
insert into public.rooms (id, name, color) values ('00000000-0000-4000-8000-0000000e0001', 'Тест', 'blue');
insert into public.services (id, room_id, name, duration_min, price_kop) values
  ('00000000-0000-4000-8000-0000000e0101', '00000000-0000-4000-8000-0000000e0001', 'Тест', 30, 0);

-- Breaks: several a day, each on a weekday.
select lives_ok(
  $$ insert into public.daily_breaks (id, room_id, weekday, "start", "end") values
     ('00000000-0000-4000-8000-0000000e0201', '00000000-0000-4000-8000-0000000e0001', 1, '11:00', '11:30'),
     ('00000000-0000-4000-8000-0000000e0202', '00000000-0000-4000-8000-0000000e0001', 1, '13:00', '13:40') $$,
  'a room can have two breaks on one weekday'
);
select throws_ok(
  $$ insert into public.daily_breaks (id, room_id, "start", "end") values
     ('00000000-0000-4000-8000-0000000e0203', '00000000-0000-4000-8000-0000000e0001', '11:00', '11:30') $$,
  '23502', null, 'a break needs a weekday'
);
select throws_ok(
  $$ insert into public.daily_breaks (id, room_id, weekday, "start", "end") values
     ('00000000-0000-4000-8000-0000000e0204', '00000000-0000-4000-8000-0000000e0001', 8, '11:00', '11:30') $$,
  '23514', null, 'a weekday is 1 to 7'
);

-- Add-on rules.
select lives_ok(
  $$ insert into public.service_addons (id, service_id, name) values
     ('00000000-0000-4000-8000-0000000e0301', '00000000-0000-4000-8000-0000000e0101', 'Без хвилин і ціни') $$,
  'an add-on may have neither minutes nor a price'
);
select throws_ok(
  $$ insert into public.service_addons (id, service_id, name, duration_min) values
     ('00000000-0000-4000-8000-0000000e0302', '00000000-0000-4000-8000-0000000e0101', 'Нуль', 0) $$,
  '23514', null, 'minutes, when set, are above 0'
);
insert into public.patients (id, name, phone_e164) values
  ('00000000-0000-4000-8000-0000000e0401', 'Тест', '+380500000009');
select throws_ok(
  $$ insert into public.appointments
     (id, patient_id, service_id, room_id, starts_at, duration_min, price_kop, status, addons) values
     ('00000000-0000-4000-8000-0000000e0501', '00000000-0000-4000-8000-0000000e0401',
      '00000000-0000-4000-8000-0000000e0101', '00000000-0000-4000-8000-0000000e0001',
      now(), 30, 0, 'active', '{}') $$,
  '23514', null, 'a visit''s add-ons are a list'
);
select col_default_is('public', 'appointments', 'addons', '[]'::jsonb, 'add-ons default to an empty list');

-- Who may read and write add-ons.
set local role anon;
select throws_ok('select 1 from public.service_addons', '42501', null, 'anon cannot read add-ons');

reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000e00b2","role":"authenticated"}', true);
select is_empty('select 1 from public.service_addons', 'a stranger reads no add-ons');
select throws_ok(
  $$ insert into public.service_addons (id, service_id, name) values
     ('00000000-0000-4000-8000-0000000e0303', '00000000-0000-4000-8000-0000000e0101', 'Чуже') $$,
  '42501', null, 'a stranger cannot add an add-on'
);

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000e00a1","role":"authenticated"}', true);
select isnt_empty('select 1 from public.service_addons', 'a listed user reads the add-ons');
select lives_ok(
  $$ insert into public.service_addons (id, service_id, name, duration_min, price_kop) values
     ('00000000-0000-4000-8000-0000000e0304', '00000000-0000-4000-8000-0000000e0101', 'Біопсія', 15, 50000) $$,
  'a listed user adds an add-on'
);

select * from finish();
rollback;
