import type { LocalDb } from './local';
import { MIGRATIONS } from './schema';

/** Brings the database to the newest migration, each one in its own transaction. */
export const migrate = async (db: LocalDb) => {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version', []);
  const current = row?.user_version ?? 0;
  if (current > MIGRATIONS.length) {
    throw new Error(
      `The database is version ${current}, newer than this app (${MIGRATIONS.length}): publish a newer update, do not roll back`,
    );
  }
  for (const [index, sql] of MIGRATIONS.entries()) {
    if (index < current) continue;
    const version = index + 1;
    try {
      await db.withTransactionAsync(async () => {
        await db.execAsync(sql);
        await db.execAsync(`PRAGMA user_version = ${version}`);
      });
    } catch (error: unknown) {
      throw new Error(`Migration ${version} of the local database failed`, { cause: error });
    }
  }
};
