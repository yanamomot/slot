import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { AuthApiError, AuthRetryableFetchError } from '@supabase/supabase-js';
import { deleteItemAsync, getItemAsync } from 'expo-secure-store';

import { reportError } from '@/features/crashes/reportProblem';

import { isListed, readAccess, unreachable } from '../access';

// The whole answer of the cloud client to `maybeSingle`, as it gives it.
type Answer = {
  data: unknown;
  error: { message: string; details: string; hint: string; code: string } | null;
  count: null;
  status: number;
  statusText: string;
};
const failure = (message: string) => ({ message, details: '', hint: '', code: '' });
let mockAnswer: Answer = { data: null, error: null, count: null, status: 200, statusText: 'OK' };

jest.mock('@/data/cloud/supabase', () => ({
  supabase: {
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => mockAnswer }) }) }),
  },
}));
jest.mock('@/features/crashes/reportProblem', () => ({ reportError: jest.fn() }));
jest.mock('@react-native-google-signin/google-signin', () => ({
  isErrorWithCode: (error: unknown) => typeof error === 'object' && error !== null && 'code' in error,
}));
jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

const stored = jest.mocked(getItemAsync);

beforeEach(() => {
  jest.clearAllMocks();
});

describe('unreachable: why the cloud gave no usable answer', () => {
  it('tells no internet from a cloud that cannot answer now', () => {
    expect(unreachable(new AuthRetryableFetchError('no answer', 0))).toBe('offline');
    expect(unreachable(new AuthRetryableFetchError('bad gateway', 502))).toBe('cloudDown');
    expect(unreachable(new AuthApiError('overloaded', 503, undefined))).toBe('cloudDown');
    expect(unreachable(new AuthApiError('too many', 429, undefined))).toBe('cloudDown');
    expect(unreachable({ code: '7', message: 'network error' })).toBe('offline');
  });

  it('gives null for anything else, so it is shown as an error', () => {
    expect(unreachable(new AuthApiError('bad token', 401, undefined))).toBeNull();
    expect(unreachable({ code: '12501', message: 'cancelled' })).toBeNull();
    expect(unreachable(new Error('bug'))).toBeNull();
  });
});

describe('isListed: whether the account may use the app', () => {
  it('is true with a row and false without one', async () => {
    mockAnswer = { data: { user_id: 'u1' }, error: null, count: null, status: 200, statusText: 'OK' };
    await expect(isListed('u1')).resolves.toBe(true);
    mockAnswer = { data: null, error: null, count: null, status: 200, statusText: 'OK' };
    await expect(isListed('u1')).resolves.toBe(false);
  });

  it('tells no internet and a cloud that cannot answer from a real refusal', async () => {
    mockAnswer = { data: null, error: failure('fetch failed'), count: null, status: 0, statusText: '' };
    expect(unreachable(await isListed('u1').catch((error: unknown) => error))).toBe('offline');
    mockAnswer = { data: null, error: failure('unavailable'), count: null, status: 503, statusText: '' };
    expect(unreachable(await isListed('u1').catch((error: unknown) => error))).toBe('cloudDown');
    mockAnswer = { data: null, error: failure('JWT expired'), count: null, status: 401, statusText: '' };
    const refused = await isListed('u1').catch((error: unknown) => error);
    expect(refused).toBeInstanceOf(Error);
    expect(unreachable(refused)).toBeNull();
  });
});

describe('readAccess: the account remembered on the phone', () => {
  it('reads a well-formed one, and gives null when there is none', async () => {
    stored.mockResolvedValueOnce(JSON.stringify({ userId: 'u1', email: 'test@example.com' }));
    await expect(readAccess()).resolves.toEqual({ userId: 'u1', email: 'test@example.com' });
    stored.mockResolvedValueOnce(null);
    await expect(readAccess()).resolves.toBeNull();
  });

  it('drops and reports a broken one, so the cloud is asked again', async () => {
    for (const broken of ['{bad', JSON.stringify({ userId: 1 })]) {
      stored.mockResolvedValueOnce(broken);
      await expect(readAccess()).resolves.toBeNull();
    }
    expect(deleteItemAsync).toHaveBeenCalledTimes(2);
    expect(reportError).toHaveBeenCalledTimes(2);
  });
});
