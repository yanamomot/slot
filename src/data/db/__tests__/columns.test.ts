import { describe, expect, it } from '@jest/globals';

import { PULL_TABLES, SCHEMAS } from '../../cloud/pull';
import { migrate } from '../migrate';
import { nodeDb } from '../nodeDb.testing';
import { COLUMNS, TABLES } from '../repository';

// A column missing from COLUMNS or from a pull schema would silently not be saved or synced.

const SYNC_FIELDS = ['created_at', 'updated_at', 'version', 'deleted'];

const tableColumns = async (): Promise<Map<string, string[]>> => {
  const db = nodeDb();
  await migrate(db);
  const found = new Map<string, string[]>();
  for (const table of PULL_TABLES) {
    const rows = await db.getAllAsync<{ name: string }>('SELECT name FROM pragma_table_info(?)', [table]);
    found.set(table, rows.map(({ name }) => name).sort());
  }
  db.close();
  return found;
};

describe('the columns of the tables', () => {
  it('are all written by the app, apart from the sync fields', async () => {
    const columns = await tableColumns();
    for (const table of TABLES) {
      expect([table, [...COLUMNS[table], ...SYNC_FIELDS].sort()]).toEqual([table, columns.get(table)]);
    }
  });

  it('are all read from the cloud', async () => {
    const columns = await tableColumns();
    for (const table of PULL_TABLES) {
      expect([table, Object.keys(SCHEMAS[table].shape).sort()]).toEqual([table, columns.get(table)]);
    }
  });
});
