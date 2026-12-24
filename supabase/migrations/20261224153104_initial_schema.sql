-- The data model (docs: the nine tables shared with the phone's SQLite, src/data/db/schema.ts).
-- Ids are UUIDs made on the phone. updated_at and version are set here by a trigger, never by a client:
-- version comes from one sequence, so a phone asks for "everything newer than the last version I got".
-- Rows are never deleted by a client: `deleted` marks a removal so it can reach the other side.
-- Access: a signed-in user sees and changes the data only while listed in app_users. No grants to anon.

create sequence public.sync_version as bigint;
-- The stamp trigger runs as the signed-in user, who needs the sequence for it.
grant usage on sequence public.sync_version to authenticated, service_role;

create function public.stamp_sync()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    new.created_at := old.created_at;
  end if;
  new.updated_at := now();
  new.version := nextval('public.sync_version');
  return new;
end;
$$;

create table public.app_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version bigint not null default 0,
  deleted boolean not null default false
);

create table public.rooms (
  id uuid primary key,
  name text not null check (name <> ''),
  color text not null,
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version bigint not null default 0,
  deleted boolean not null default false
);

create table public.working_hours (
  id uuid primary key,
  room_id uuid not null references public.rooms (id) deferrable initially deferred,
  weekday smallint not null check (weekday between 1 and 7),
  "start" time not null,
  "end" time not null check ("end" > "start"),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version bigint not null default 0,
  deleted boolean not null default false
);
create unique index working_hours_room_weekday on public.working_hours (room_id, weekday) where not deleted;
create index working_hours_room on public.working_hours (room_id);

create table public.daily_breaks (
  id uuid primary key,
  room_id uuid not null references public.rooms (id) deferrable initially deferred,
  "start" time not null,
  "end" time not null check ("end" > "start"),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version bigint not null default 0,
  deleted boolean not null default false
);
create unique index daily_breaks_room_active on public.daily_breaks (room_id) where not deleted;
create index daily_breaks_room on public.daily_breaks (room_id);

create table public.services (
  id uuid primary key,
  room_id uuid not null references public.rooms (id) deferrable initially deferred,
  name text not null check (name <> ''),
  duration_min integer not null check (duration_min > 0),
  price_kop integer not null check (price_kop >= 0),
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version bigint not null default 0,
  deleted boolean not null default false
);
create index services_room on public.services (room_id);

create table public.patients (
  id uuid primary key,
  name text not null check (name <> ''),
  phone_e164 text not null check (phone_e164 ~ '^\+[1-9][0-9]{6,14}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version bigint not null default 0,
  deleted boolean not null default false
);
create index patients_phone on public.patients (phone_e164);
create index patients_name_lower on public.patients (lower(name) text_pattern_ops);

create table public.appointments (
  id uuid primary key,
  patient_id uuid not null references public.patients (id) deferrable initially deferred,
  service_id uuid not null references public.services (id) deferrable initially deferred,
  room_id uuid not null references public.rooms (id) deferrable initially deferred,
  starts_at timestamptz not null,
  duration_min integer not null check (duration_min > 0),
  price_kop integer not null check (price_kop >= 0),
  status text not null check (status in ('active', 'cancelled')),
  attended boolean,
  reminder text check (reminder in ('confirmed', 'no_answer')),
  reminder_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version bigint not null default 0,
  deleted boolean not null default false
);
create index appointments_room_start on public.appointments (room_id, starts_at);
create index appointments_patient on public.appointments (patient_id);
create index appointments_service on public.appointments (service_id);

create table public.closures (
  id uuid primary key,
  room_id uuid references public.rooms (id) deferrable initially deferred,
  date_from date not null,
  date_to date not null check (date_to >= date_from),
  "start" time,
  "end" time,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version bigint not null default 0,
  deleted boolean not null default false,
  check (("start" is null and "end" is null) or ("start" < "end" and date_from = date_to))
);
create index closures_room on public.closures (room_id);

create table public.settings (
  key text primary key,
  value text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version bigint not null default 0,
  deleted boolean not null default false
);

-- Every table: server stamps, a version index for "newer than", RLS on.
do $$
declare
  t text;
begin
  foreach t in array array['app_users', 'rooms', 'working_hours', 'daily_breaks', 'services', 'patients',
                           'appointments', 'closures', 'settings']
  loop
    execute format('create trigger stamp_sync before insert or update on public.%I
                    for each row execute function public.stamp_sync()', t);
    execute format('create index %I on public.%I (version)', t || '_version', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
  end loop;
end;
$$;

-- app_users and settings: read only from the phone; app_users only the user's own row.
grant select on public.app_users, public.settings to authenticated;
create policy "own row" on public.app_users for select to authenticated
  using (user_id = (select auth.uid()));
create policy "app users read" on public.settings for select to authenticated
  using ((select exists (select 1 from public.app_users u where u.user_id = (select auth.uid()))));

-- The clinic's data: read, add and change while listed in app_users; no delete grant (soft deletes).
do $$
declare
  t text;
begin
  foreach t in array array['rooms', 'working_hours', 'daily_breaks', 'services', 'patients', 'appointments',
                           'closures']
  loop
    execute format('grant select, insert, update on public.%I to authenticated', t);
    execute format('create policy "app users" on public.%I for all to authenticated
                    using ((select exists (select 1 from public.app_users u where u.user_id = (select auth.uid()))))
                    with check ((select exists (select 1 from public.app_users u where u.user_id = (select auth.uid()))))',
                   t);
  end loop;
end;
$$;

insert into public.settings (key, value) values ('retention_months', '6');
