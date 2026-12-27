import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { getItemAsync, setItemAsync } from 'expo-secure-store';
import { deleteDatabaseAsync, openDatabaseAsync } from 'expo-sqlite';

import { openDatabase } from '../open';

jest.mock('expo-crypto', () => ({ getRandomBytesAsync: jest.fn(async (size: number) => new Uint8Array(size)) }));
jest.mock('expo-secure-store', () => ({ getItemAsync: jest.fn(), setItemAsync: jest.fn() }));
jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn(), deleteDatabaseAsync: jest.fn() }));
jest.mock('@/features/crashes/reportProblem', () => ({ reportProblem: jest.fn() }));
jest.mock('../migrate', () => ({ migrate: jest.fn() }));

const STORED_KEY = 'ab'.repeat(32);
const NOT_A_DATABASE = new Error('file is not a database');

/** A database whose file opens only if `readable`. */
const database = (readable: boolean) => ({
  getFirstAsync: jest.fn(async (sql: string) => {
    if (sql.startsWith('PRAGMA cipher_version')) return { cipher_version: '4' };
    if (!readable) throw NOT_A_DATABASE;
    return { count: 0 };
  }),
  execAsync: jest.fn(async () => {}),
  closeAsync: jest.fn(async () => {}),
});

const opens = (...readable: boolean[]) => {
  for (const item of readable) jest.mocked(openDatabaseAsync).mockResolvedValueOnce(database(item) as never);
};

describe('openDatabase', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(openDatabaseAsync).mockReset();
  });

  it('never deletes a file that the stored key cannot read', async () => {
    jest.mocked(getItemAsync).mockResolvedValue(STORED_KEY);
    opens(false);
    await expect(openDatabase()).rejects.toThrow('cannot be read');
    expect(deleteDatabaseAsync).not.toHaveBeenCalled();
    expect(setItemAsync).not.toHaveBeenCalled();
  });

  it('saves a new key only once the file it could not read is gone', async () => {
    jest.mocked(getItemAsync).mockResolvedValue(null);
    opens(false, true);
    const order: string[] = [];
    jest.mocked(deleteDatabaseAsync).mockImplementation(async () => void order.push('delete'));
    jest.mocked(setItemAsync).mockImplementation(async () => void order.push('save key'));
    await openDatabase();
    expect(order).toEqual(['delete', 'save key']);
  });

  it('saves no key when the old file cannot be deleted, so the next start tries again', async () => {
    jest.mocked(getItemAsync).mockResolvedValue(null);
    opens(false);
    jest.mocked(deleteDatabaseAsync).mockRejectedValue(new Error('disk full'));
    await expect(openDatabase()).rejects.toThrow('disk full');
    expect(setItemAsync).not.toHaveBeenCalled();
  });
});
