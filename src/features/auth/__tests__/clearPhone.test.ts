import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { reportError } from '@/features/crashes/reportProblem';

import { clearPhone, forgetWipeOwed, isWipeOwed, markWipeOwed, signOutOwingWipe } from '../clearPhone';

const mockStore = new Map<string, string>();

jest.mock('@/features/crashes/reportProblem', () => ({ reportError: jest.fn() }));
jest.mock('expo-sqlite/kv-store', () => ({
  getItemSync: (key: string) => mockStore.get(key) ?? null,
  setItemSync: (key: string, value: string) => mockStore.set(key, value),
  removeItemSync: (key: string) => mockStore.delete(key),
}));

describe('clearPhone', () => {
  const forgetSession = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    mockStore.clear();
    markWipeOwed();
  });

  it('takes the records off and owes nothing more', async () => {
    expect(await clearPhone({ wipe: () => Promise.resolve(), forgetSession })).toBe(true);
    expect(isWipeOwed()).toBe(false);
    expect(forgetSession).toHaveBeenCalledTimes(1);
  });

  it('reports a failed wipe, still owes it, and forgets the session anyway', async () => {
    const failure = new Error('disk I/O error');
    expect(await clearPhone({ wipe: () => Promise.reject(failure), forgetSession })).toBe(false);
    expect(isWipeOwed()).toBe(true);
    expect(forgetSession).toHaveBeenCalledTimes(1);
    expect(reportError).toHaveBeenCalledWith('Could not take the records off the phone after a sign-out', failure);
  });

  it('owes nothing after a sign-in again', () => {
    forgetWipeOwed();
    expect(isWipeOwed()).toBe(false);
  });
});

describe('signOutOwingWipe', () => {
  beforeEach(() => mockStore.clear());

  it('owes the wipe before the session ends, so a restart in between still wipes', async () => {
    let owedAtSignOut = false;
    await signOutOwingWipe(() => {
      owedAtSignOut = isWipeOwed();
      return Promise.resolve(true);
    });
    expect(owedAtSignOut).toBe(true);
    expect(isWipeOwed()).toBe(true);
  });

  it('owes nothing when the session did not end', async () => {
    await signOutOwingWipe(() => Promise.resolve(false));
    expect(isWipeOwed()).toBe(false);
  });
});
