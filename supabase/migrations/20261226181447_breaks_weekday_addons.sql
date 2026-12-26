-- Breaks by weekday and service add-ons (design: docs/superpowers/specs/2026-12-26-breaks-addons-design.md).

-- 1. Breaks: any number per room and weekday. Each live break becomes one row per weekday its room works;
-- the old row is marked deleted, so phones drop it through sync.
alter table public.daily_breaks add column weekday smallint check (weekday between 1 and 7);
drop index public.daily_breaks_room_active;
create index daily_breaks_room_weekday on public.daily_breaks (room_id, weekday);

insert into public.daily_breaks (id, room_id, weekday, "start", "end")
select gen_random_uuid(), b.room_id, h.weekday, b."start", b."end"
from public.daily_breaks b
join public.working_hours h on h.room_id = b.room_id and not h.deleted
where not b.deleted and b.weekday is null;

update public.daily_breaks set deleted = true where weekday is null and not deleted;
-- Deleted rows keep a weekday too, so the column can be required; their value is never read.
update public.daily_breaks set weekday = 1 where weekday is null;
-- The room references are deferred: check them now, or the table cannot be altered in this transaction.
set constraints all immediate;
alter table public.daily_breaks alter column weekday set not null;

-- 2. The add-ons of a service: name, and optionally minutes and a price added to the procedure.
create table public.service_addons (
  id uuid primary key,
  service_id uuid not null references public.services (id) deferrable initially deferred,
  name text not null check (name <> ''),
  duration_min integer check (duration_min > 0),
  price_kop integer check (price_kop >= 0),
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version bigint not null default 0,
  deleted boolean not null default false
);
create index service_addons_service on public.service_addons (service_id);
create index service_addons_version on public.service_addons (version);
create trigger stamp_sync before insert or update on public.service_addons
  for each row execute function public.stamp_sync();
alter table public.service_addons enable row level security;
revoke all on public.service_addons from anon;
revoke truncate, references, trigger, maintain on public.service_addons from authenticated;
grant select, insert, update, delete on public.service_addons to service_role;
grant select, insert, update on public.service_addons to authenticated;
create policy "app users" on public.service_addons for all to authenticated
  using ((select exists (select 1 from public.app_users u where u.user_id = (select auth.uid()))))
  with check ((select exists (select 1 from public.app_users u where u.user_id = (select auth.uid()))));

-- 3. A visit keeps what was picked, as it was then: [{ id, name, minutes, priceKop }]. Its duration_min and
-- price_kop stay the totals.
alter table public.appointments
  add column addons jsonb not null default '[]' check (jsonb_typeof(addons) = 'array');

-- 4. Retention: deletion traces of add-ons go after 30 days; a service trace goes only once no add-on
-- row points to it (the reference would refuse it).
create or replace function private.apply_retention()
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  months integer;
  cutoff timestamptz;
  trace_cutoff timestamptz := now() - interval '30 days';
  deleted_rows jsonb := '{}';
  n integer;
begin
  select value::integer into months from public.settings where key = 'retention_months' and not deleted;
  if months is null or months < 1 then
    raise exception 'settings.retention_months is missing or below 1';
  end if;
  cutoff := now() - make_interval(months => months);

  delete from public.appointments
  where starts_at < cutoff or (deleted and updated_at < trace_cutoff);
  get diagnostics n = row_count;
  deleted_rows := deleted_rows || jsonb_build_object('appointments', n);

  delete from public.closures
  where date_to < (cutoff at time zone 'Europe/Kyiv')::date or (deleted and updated_at < trace_cutoff);
  get diagnostics n = row_count;
  deleted_rows := deleted_rows || jsonb_build_object('closures', n);

  delete from public.working_hours where deleted and updated_at < trace_cutoff;
  get diagnostics n = row_count;
  deleted_rows := deleted_rows || jsonb_build_object('working_hours', n);

  delete from public.daily_breaks where deleted and updated_at < trace_cutoff;
  get diagnostics n = row_count;
  deleted_rows := deleted_rows || jsonb_build_object('daily_breaks', n);

  delete from public.patients p
  where not exists (select 1 from public.appointments a where a.patient_id = p.id)
    and (p.updated_at < cutoff or (p.deleted and p.updated_at < trace_cutoff));
  get diagnostics n = row_count;
  deleted_rows := deleted_rows || jsonb_build_object('patients', n);

  delete from public.service_addons where deleted and updated_at < trace_cutoff;
  get diagnostics n = row_count;
  deleted_rows := deleted_rows || jsonb_build_object('service_addons', n);

  delete from public.services s
  where s.deleted and s.updated_at < trace_cutoff
    and not exists (select 1 from public.appointments a where a.service_id = s.id)
    and not exists (select 1 from public.service_addons x where x.service_id = s.id);
  get diagnostics n = row_count;
  deleted_rows := deleted_rows || jsonb_build_object('services', n);

  delete from public.rooms r
  where r.deleted and r.updated_at < trace_cutoff
    and not exists (select 1 from public.appointments a where a.room_id = r.id)
    and not exists (select 1 from public.services s where s.room_id = r.id)
    and not exists (select 1 from public.working_hours h where h.room_id = r.id)
    and not exists (select 1 from public.daily_breaks b where b.room_id = r.id)
    and not exists (select 1 from public.closures c where c.room_id = r.id);
  get diagnostics n = row_count;
  deleted_rows := deleted_rows || jsonb_build_object('rooms', n);

  insert into private.retention_runs (retention_months, deleted) values (months, deleted_rows);
  return deleted_rows;
end;
$$;
revoke execute on function private.apply_retention() from public, anon, authenticated;
