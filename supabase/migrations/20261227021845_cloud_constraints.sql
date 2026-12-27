-- The cloud refuses what the phone could not read: one bad row, typed in the SQL editor, would stop every
-- pull (src/data/cloud/pull.ts). Rows written by the app already pass all of these.

-- A part of a day has both times. The check of the first migration lets one of the two stay null.
alter table public.closures add constraint closures_both_times check (num_nulls("start", "end") in (0, 2));

-- Times are whole minutes: the phone keeps "HH:MM".
alter table public.working_hours add constraint working_hours_whole_minutes
  check (extract(second from "start") = 0 and extract(second from "end") = 0);
alter table public.daily_breaks add constraint daily_breaks_whole_minutes
  check (extract(second from "start") = 0 and extract(second from "end") = 0);
alter table public.closures add constraint closures_whole_minutes
  check (extract(second from "start") = 0 and extract(second from "end") = 0);

-- The room colours the app can draw (roomPalettes in src/theme/tokens.ts). A new colour needs a new
-- migration, pushed before the app that offers it.
alter table public.rooms add constraint rooms_known_color
  check (color in ('blue', 'purple', 'teal', 'orange', 'pink', 'green'));

-- A picked add-on is an object with exactly these keys.
alter table public.appointments add constraint appointments_addon_keys check (
  not jsonb_path_exists(addons, 'strict $[*] ? (@.type() != "object")')
  and not jsonb_path_exists(addons, '$[*].keyvalue() ? (@.key != "id" && @.key != "name"
    && @.key != "minutes" && @.key != "priceKop")')
  and not jsonb_path_exists(addons, '$[*] ? (!(exists(@.id)) || !(exists(@.name))
    || !(exists(@.minutes)) || !(exists(@.priceKop)))')
);

-- Rows are only marked deleted. No migration grants a delete; this also covers a restore into a project
-- whose default privileges differ.
revoke delete on public.app_users, public.rooms, public.working_hours, public.daily_breaks, public.services,
  public.service_addons, public.patients, public.appointments, public.closures, public.settings
  from authenticated;
