import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import Storage from 'expo-sqlite/kv-store';

import { ERROR_LOG_LIMIT } from '@/config';

import { logEvent, readErrorLog } from '../errorLog';

const mockStored = new Map<string, string>();

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: {
    getItemSync: jest.fn((key: string) => mockStored.get(key) ?? null),
    setItemSync: jest.fn((key: string, value: string) => mockStored.set(key, value)),
  },
}));

describe('the error log', () => {
  beforeEach(() => {
    mockStored.clear();
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('keeps the last events only, oldest first', () => {
    for (let index = 0; index <= ERROR_LOG_LIMIT; index += 1) logEvent(`event ${index}`);
    const lines = readErrorLog();
    expect(lines).toHaveLength(ERROR_LOG_LIMIT);
    expect(lines[0]).toMatch(/ event 1$/);
    expect(lines.at(-1)).toMatch(new RegExp(` event ${ERROR_LOG_LIMIT}$`));
  });

  it('starts over when what is stored cannot be read', () => {
    mockStored.set('error-log', '{broken');
    logEvent('after');
    expect(readErrorLog()).toHaveLength(1);
  });

  it('never throws on a phone that cannot write', () => {
    jest.mocked(Storage.setItemSync).mockImplementationOnce(() => {
      throw new Error('disk full');
    });
    expect(() => logEvent('lost')).not.toThrow();
  });
});
