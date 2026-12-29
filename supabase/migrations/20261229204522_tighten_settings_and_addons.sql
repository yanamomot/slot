-- The app only reads the settings and its own row of app_users. The project's default privileges also gave
-- authenticated INSERT and UPDATE there, and RLS turns an update with no policy into a silent no-op, not a
-- refusal. Take the rights away, so a change is refused outright.
revoke insert, update on public.settings, public.app_users from authenticated;

-- A visit's add-ons are a list. On an object the strict wildcard raised 22039 instead of failing the check,
-- and the parts of an AND run in no fixed order: test the type first, inside a CASE.
alter table public.appointments drop constraint appointments_addon_keys;
alter table public.appointments add constraint appointments_addon_keys check (
  case
    when jsonb_typeof(addons) <> 'array' then false
    else not jsonb_path_exists(addons, 'strict $[*] ? (@.type() != "object")')
      and not jsonb_path_exists(addons, '$[*].keyvalue() ? (@.key != "id" && @.key != "name"
        && @.key != "minutes" && @.key != "priceKop")')
      and not jsonb_path_exists(addons, '$[*] ? (!(exists(@.id)) || !(exists(@.name))
        || !(exists(@.minutes)) || !(exists(@.priceKop)))')
  end
);
