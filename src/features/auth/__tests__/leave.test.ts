import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { GoogleSignin } from '@react-native-google-signin/google-signin';
import { AuthApiError, AuthRetryableFetchError, type AuthError } from '@supabase/supabase-js';
import { deleteItemAsync } from 'expo-secure-store';

import { reportError } from '@/features/crashes/reportProblem';

import { isLeaving, leave } from '../leave';

const mockSignOut = jest.fn<() => Promise<{ error: AuthError | null }>>();

jest.mock('@/data/cloud/supabase', () => ({ supabase: { auth: { signOut: () => mockSignOut() } } }));
jest.mock('@/features/crashes/reportProblem', () => ({ reportError: jest.fn() }));
jest.mock('@react-native-google-signin/google-signin', () => ({
  GoogleSignin: { signOut: jest.fn() },
  isErrorWithCode: () => false,
}));
jest.mock('expo-secure-store', () => ({ deleteItemAsync: jest.fn() }));

describe('leave', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, 'warn').mockImplementation(() => {});
  });

  it.each([
    ['no error', null],
    ['no internet', new AuthRetryableFetchError('Network request failed', 0)],
    ['a cloud that is down', new AuthRetryableFetchError('Bad gateway', 502)],
  ])('forgets Google and the account with %s, and reports nothing', async (_case, error) => {
    mockSignOut.mockResolvedValue({ error });
    await leave();
    expect(GoogleSignin.signOut).toHaveBeenCalled();
    expect(deleteItemAsync).toHaveBeenCalled();
    expect(reportError).not.toHaveBeenCalled();
    expect(isLeaving()).toBe(false);
  });

  it('still signs out on any other answer of the cloud, and reports it', async () => {
    const error = new AuthApiError('Bad request', 400, 'bad_json');
    mockSignOut.mockResolvedValue({ error });
    await leave();
    expect(deleteItemAsync).toHaveBeenCalled();
    expect(reportError).toHaveBeenCalledWith(expect.any(String), error);
  });
});
