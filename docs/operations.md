# Operations

The scheduled jobs (keep the database awake, nightly encrypted backup, monthly restore check) and their step-by-step runbooks live in a separate **private** repository, because their logs and secrets reach the database. This page only says where to look.

| Sign | Runbook in the private repository |
| --- | --- |
| Supabase writes about pausing, the keep-awake job fails, or the app shows «Хмара тимчасово недоступна» | `docs/paused.md`: resume the project in the dashboard |
| The database is lost or damaged | `docs/restore.md`: restore the latest copy into a new project |
| The phone is lost or stolen | `docs/lost-phone.md`: close access, set up a new phone |

Before and after a restore:

- Do not sign out and do not clear the app's data: the phone may hold records newer than the copy.
- The copy does not carry everything. Compare the new project with `supabase/migrations/`: the access policy of the `releases` bucket, the scheduled cleanup jobs and the migration history.

A new or wiped phone first runs the bundle inside the APK. Until production APK 5, keep it online, wait a minute, then close and open the app so it takes the latest update (see [Rollback](release/rollback.md)).
