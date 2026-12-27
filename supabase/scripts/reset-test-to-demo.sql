-- Empties the records of the TEST project (slot-test), so the emulator can send the demo day again.
-- The accounts (app_users) and settings stay. It refuses to run anywhere without the test marker,
-- `settings.project = 'test'`, which only slot-test has (set by hand, never by a migration).
--
-- Use: run this file on slot-test (SQL editor or MCP), then on the emulator open slot://dev/reset (the
-- demo day moved to today by the phone's real clock, every row queued) and slot://dev/sync (the queue
-- sent). A clock pinned by the Maestro flows (slot://dev/clock?at=demo) keeps it on 15 December instead.
-- The guard and the truncate are one statement: a client that goes on after an error still truncates nothing.
do $$
begin
  if (select value from public.settings where key = 'project') is distinct from 'test' then
    raise exception 'Not the test project: settings.project is not ''test''';
  end if;

  truncate public.appointments, public.closures, public.daily_breaks, public.working_hours, public.service_addons,
    public.services, public.patients, public.rooms;
end
$$;
