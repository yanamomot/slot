/// <reference types="node" />
import { describe, expect, it } from '@jest/globals';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { roomPalettes } from '@/theme/tokens';

import { MIGRATIONS } from '../schema';

// One data model on both sides: the phone's tables (schema.ts) and the cloud's (supabase/migrations) have
// the same tables with the same columns, so a row can travel either way as it is. The sync's own tables
// live only on the phone.

const PHONE_ONLY = new Set(['outbox', 'sync_state']);

const MIGRATIONS_DIR = join(__dirname, '../../../../supabase/migrations');

/** Table name → its column names, from every CREATE TABLE and ADD COLUMN in the SQL, in their order; a
 * table created again replaces the one before. Constraints are not columns. */
const tablesIn = (sql: string): Map<string, string[]> => {
  const tables = new Map<string, string[]>();
  const statements =
    /create table (?:public\.)?(\w+) \(([\s\S]*?)\n\);|alter table (?:public\.)?(\w+)\s+add column "?(\w+)"?/gi;
  for (const [, created, body, altered, added] of sql.matchAll(statements)) {
    if (created !== undefined && body !== undefined) {
      const columns = body
        .split('\n')
        .map((line) => /^\s*"?(\w+)"?\s/.exec(line)?.[1])
        .filter((column): column is string => column !== undefined && column.toLowerCase() !== 'check');
      tables.set(created.toLowerCase(), columns.sort());
    } else if (altered !== undefined && added !== undefined) {
      const columns = tables.get(altered.toLowerCase());
      if (!columns) throw new Error(`A column added to unknown table ${altered}`);
      tables.set(altered.toLowerCase(), [...columns, added.toLowerCase()].sort());
    } else throw new Error('Unreadable CREATE TABLE or ADD COLUMN');
  }
  return tables;
};

const cloudSql = readdirSync(MIGRATIONS_DIR)
  .filter((file) => file.endsWith('.sql'))
  .sort()
  .map((file) => readFileSync(join(MIGRATIONS_DIR, file), 'utf8'))
  .join('\n');

describe('the cloud schema', () => {
  it('has the same tables and columns as the phone', () => {
    const phone = new Map([...tablesIn(MIGRATIONS.join('\n'))].filter(([name]) => !PHONE_ONLY.has(name)));
    expect(phone.size).toBe(10);
    expect(Object.fromEntries(tablesIn(cloudSql))).toEqual(Object.fromEntries(phone));
  });

  it('allows exactly the room colours the app can draw', () => {
    const allowed = [...cloudSql.matchAll(/check \(color in \(([^)]*)\)/g)].at(-1)?.[1];
    expect(
      allowed
        ?.split(',')
        .map((color) => color.trim().replaceAll("'", ''))
        .sort(),
    ).toEqual(Object.keys(roomPalettes.light).sort());
  });
});
