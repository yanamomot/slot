-- The sliding window of stored records (docs: data rules). Once a day the server deletes for good, in one
-- transaction, and logs how much went:
--   past visits older than settings.retention_months, cancelled ones too;
--   people with no visit left whose row has not changed for that long (a person just booked offline is kept);
--   closures that ended before it;
--   traces of deletion (deleted = true) older than 30 days.
-- Future visits and the clinic's settings (rooms, services, hours, breaks) are never deleted, only their
-- traces of deletion, and a row other rows still point to stays. The phone does the same in its database.
-- These deletes leave no trace for the phone to pull, which is why it runs the same rules itself.

create extension if not exists pg_cron with schema pg_catalog;
grant usage on schema cron to postgres;
grant all privileges on all tables in schema cron to postgres;

-- Not exposed through the Data API: nothing here is for the phone.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table private.retention_runs (
  id bigint generated always as identity primary key,
  ran_at timestamptz not null default now(),
  retention_months integer not null,
  deleted jsonb not null
);
revoke all on private.retention_runs from public, anon, authenticated;

create function private.apply_retention()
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

  delete from public.services s
  where s.deleted and s.updated_at < trace_cutoff
    and not exists (select 1 from public.appointments a where a.service_id = s.id);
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

-- 01:30 UTC: the clinic's night (03:30 or 04:30 in Kyiv).
select cron.schedule('retention', '30 1 * * *', 'select private.apply_retention()');
-- The run history of pg_cron is never cleaned by itself.
select cron.schedule(
  'cron-history-cleanup',
  '0 1 * * *',
  $$ delete from cron.job_run_details where end_time < now() - interval '30 days' $$
);
