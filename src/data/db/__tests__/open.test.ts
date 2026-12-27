import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { openDatabase } from '../open';

const mockCalls: string[] = [];
/** Whether a file encrypted with a key that is gone lies on the phone. */
let mockLeftover = false;
let mockStored: string | null = null;

jest.mock('expo-crypto', () => ({ getRandomBytesAsync: async (size: number) => new Uint8Array(size) }));
jest.mock('expo-secure-store', () => ({
  getItemAsync: async () => mockStored,
  setItemAsync: async (_name: string, key: string) => {
    mockCalls.push('save key');
    mockStored = key;
  },
}));
jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: async () => ({
    getFirstAsync: async (sql: string) => {
      if (sql === 'PRAGMA cipher_version') return { cipher_version: '4' };
      if (mockLeftover) throw new Error('file is not a database');
      return null;
    },
    execAsync: async (sql: string) => {
      mockCalls.push(sql.startsWith('PRAGMA key') ? 'use key' : sql);
    },
    closeAsync: async () => {},
  }),
  deleteDatabaseAsync: async () => {
    mockCalls.push('delete file');
    mockLeftover = false;
  },
}));
jest.mock('@/features/crashes/reportProblem', () => ({ reportProblem: jest.fn() }));
jest.mock('../migrate', () => ({
  migrate: async () => {
    mockCalls.push('migrate');
  },
}));

describe('openDatabase with no stored key', () => {
  beforeEach(() => {
    mockCalls.length = 0;
    mockStored = null;
    mockLeftover = false;
  });

  it('saves the new key before anything is written with it', async () => {
    await openDatabase();
    expect(mockCalls).toEqual(['use key', 'save key', 'PRAGMA journal_mode = WAL', 'migrate']);
  });

  it('deletes an unreadable file before the key is saved, so a stop in between is met again', async () => {
    mockLeftover = true;
    await openDatabase();
    expect(mockCalls).toEqual([
      'use key',
      'delete file',
      'use key',
      'save key',
      'PRAGMA journal_mode = WAL',
      'migrate',
    ]);
  });
});
