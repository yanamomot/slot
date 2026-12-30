# Operations

The scheduled jobs (keep the database awake, nightly encrypted backup, monthly restore check) and their step-by-step runbooks live in a separate **private** repository, because their logs and secrets reach the database. This page only says where to look.

| Sign                                                                                                   | Runbook in the private repository                             |
| ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------- |
| Supabase writes about pausing, the keep-awake job fails, or the app shows «Хмара тимчасово недоступна» | `docs/paused.md`: resume the project in the dashboard         |
| The database is lost or damaged                                                                        | `docs/restore.md`: restore the latest copy into a new project |
| The phone is lost or stolen                                                                            | `docs/lost-phone.md`: close access, set up a new phone        |

Before and after a restore:

- Do not sign out and do not clear the app's data: the phone may hold records newer than the copy.
- The copy does not carry everything. Compare the new project with `supabase/migrations/`: the access policy of the `releases` bucket, the scheduled cleanup jobs and the migration history.

A new or wiped phone first runs the bundle inside the APK. Install the newest production APK from the `releases` bucket, keep it online, wait a minute, then close and open the app so it takes the latest update (see [Rollback](release/rollback.md)).

## One writer

The cloud has one writer, the clinic's phone. Do not edit rows in the dashboard or add a second phone to the same project: a pull reads by version with a small overlap, so a row another client writes while a pull runs can be skipped (`src/data/cloud/pull.ts`).

## «Щось пішло не так» on every start

«Спробувати ще раз» cannot fix these. Do not clear the app's data and do not reinstall: changes the cloud has not taken yet exist only on the phone. Read the error in Sentry:

| Error                                         | What to do                                                                                                                |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `newer than this app`                         | an older bundle runs on a newer database: publish a newer update ([Rollback](release/rollback.md))                        |
| `Migration N of the local database failed`    | the migration was rolled back: fix it and publish an update                                                               |
| `cannot be read with its key`, `wrong format` | the file or its key is damaged. Only clearing the data recovers, with a restore from the cloud; what was not sent is lost |
| `is not set`                                  | the build or update was made without that environment variable: publish again with it                                     |

## What reaches the developer

The message «Яна отримає сповіщення» rests on two signs: the keep-awake job of the private repository, and Sentry, told by the app after a day of the cloud answering with errors while changes wait. A phone that stays closed, or a failure it reads as no internet, sends neither.
