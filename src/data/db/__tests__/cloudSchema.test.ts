/// <reference types="node" />
import { describe, expect, it } from '@jest/globals';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { MIGRATIONS } from '../schema';

// One data model on both sides: the phone's tables (schema.ts) and the cloud's (supabase/migrations) have
// the same tables with the same columns, so a row can travel either way as it is. The sync's own tables
// live only on the phone.

const PHONE_ONLY = new Set(['outbox', 'sync_state']);

const MIGRATIONS_DIR = join(__dirname, '../../../../supabase/migrations');

/** Table name → its column names, from every CREATE TABLE in the SQL; constraints are not columns. */
const tablesIn = (sql: string): Map<string, string[]> => {
  const tables = new Map<string, string[]>();
  for (const [, name, body] of sql.matchAll(/create table (?:public\.)?(\w+) \(([\s\S]*?)\n\);/gi)) {
    if (name === undefined || body === undefined) throw new Error('Unreadable CREATE TABLE');
    const columns = body
      .split('\n')
      .map((line) => /^\s*"?(\w+)"?\s/.exec(line)?.[1])
      .filter((column): column is string => column !== undefined && column.toLowerCase() !== 'check');
    tables.set(name.toLowerCase(), columns.sort());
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
    expect(phone.size).toBe(9);
    expect(Object.fromEntries(tablesIn(cloudSql))).toEqual(Object.fromEntries(phone));
  });
});
