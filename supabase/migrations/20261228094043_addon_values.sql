-- The values of a picked add-on, as the phone reads them (ADDON_PICKS in src/data/addons.ts): the id and
-- the name are non-empty text, the minutes a whole number above 0 or null, the price in kopiykas a whole
-- number from 0 or null. 20261227021845_cloud_constraints.sql checks only the keys, so a value typed by
-- hand in the SQL editor (minutes as "30") would stop every pull and every restore.
alter table public.appointments add constraint appointments_addon_values check (
  not jsonb_path_exists(addons, '$[*] ? (
    @.id.type() != "string" || @.id == ""
    || @.name.type() != "string" || @.name == ""
    || (@.minutes.type() != "null"
      && (@.minutes.type() != "number" || @.minutes < 1 || @.minutes.floor() != @.minutes))
    || (@.priceKop.type() != "null"
      && (@.priceKop.type() != "number" || @.priceKop < 0 || @.priceKop.floor() != @.priceKop))
  )')
);
