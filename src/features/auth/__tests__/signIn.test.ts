import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { GoogleSignin } from '@react-native-google-signin/google-signin';
import { AuthApiError, AuthRetryableFetchError, type AuthError, type User } from '@supabase/supabase-js';

import { reportError } from '@/features/crashes/reportProblem';

import { isListed, saveAccess } from '../access';
import { dropSession, leave } from '../leave';
import type { AuthState } from '../open';
import { signInWithGoogle } from '../signIn';

type CloudAnswer = { data: { user: User }; error: AuthError | null };

const mockSignInWithIdToken = jest.fn<() => Promise<CloudAnswer>>();

jest.mock('@/data/cloud/supabase', () => ({
  supabase: { auth: { signInWithIdToken: () => mockSignInWithIdToken() } },
}));
jest.mock('@/features/crashes/reportProblem', () => ({ reportError: jest.fn() }));
jest.mock('@react-native-google-signin/google-signin', () => ({
  GoogleSignin: { hasPlayServices: jest.fn(), signIn: jest.fn(), signOut: jest.fn() },
  isCancelledResponse: () => false,
  isErrorWithCode: (error: unknown) => typeof error === 'object' && error !== null && 'code' in error,
  statusCodes: { IN_PROGRESS: 'IN_PROGRESS' },
}));
jest.mock('../leave', () => ({ dropSession: jest.fn(), leave: jest.fn() }));
jest.mock('../access', () => ({ isListed: jest.fn(), saveAccess: jest.fn(), unreachable: jest.fn(() => null) }));

const USER = { id: 'u1', email: 'admin@example.com' } as User;
const RELOGIN: AuthState = { kind: 'signedIn', email: 'admin@example.com', welcome: false, relogin: true };
const SIGNED_OUT: AuthState = { kind: 'signedOut', problem: null };

const run = async (from: AuthState) => {
  const update = await signInWithGoogle(from.kind === 'signedIn', () => () => true);
  return update ? update(from) : from;
};

describe('signInWithGoogle', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(GoogleSignin.signIn).mockResolvedValue({ type: 'success', data: { idToken: 'token' } } as never);
    mockSignInWithIdToken.mockResolvedValue({ data: { user: USER }, error: null });
    jest.mocked(isListed).mockResolvedValue(true);
  });

  it('goes back to the records after a renewal', async () => {
    expect(await run(RELOGIN)).toEqual({ ...RELOGIN, relogin: false });
    expect(saveAccess).toHaveBeenCalled();
  });

  it('keeps the records and their account when another account is picked for a renewal', async () => {
    jest.mocked(isListed).mockResolvedValue(false);
    expect(await run(RELOGIN)).toEqual({ ...RELOGIN, signInProblem: 'noAccess' });
    expect(dropSession).toHaveBeenCalled();
    expect(leave).not.toHaveBeenCalled();
  });

  it('keeps the records when an account the cloud never saw is picked', async () => {
    const error = new AuthApiError('Signups not allowed', 422, 'signup_disabled');
    mockSignInWithIdToken.mockResolvedValue({ data: { user: USER }, error });
    expect(await run(RELOGIN)).toEqual({ ...RELOGIN, signInProblem: 'noAccess' });
    expect(await run(SIGNED_OUT)).toEqual({ kind: 'signedOut', problem: 'noAccess' });
  });

  it('turns an account off the list back to the sign-in screen on a first sign-in', async () => {
    jest.mocked(isListed).mockResolvedValue(false);
    expect(await run(SIGNED_OUT)).toEqual({ kind: 'signedOut', problem: 'noAccess' });
    expect(leave).toHaveBeenCalled();
  });

  it('says it did not work, and reports it, instead of the crash screen on any other error', async () => {
    const error = new AuthRetryableFetchError('Play services are missing', 0);
    jest.mocked(GoogleSignin.hasPlayServices).mockRejectedValueOnce(error).mockRejectedValueOnce(error);
    expect(await run(RELOGIN)).toEqual({ ...RELOGIN, signInProblem: 'failed' });
    expect(await run(SIGNED_OUT)).toEqual({ kind: 'signedOut', problem: 'failed' });
    expect(reportError).toHaveBeenCalledWith('Could not sign in', error);
  });

  it('tells the developer what to check when Google says the client is set up wrong', async () => {
    const error = Object.assign(new Error('DEVELOPER_ERROR'), { code: '10' });
    jest.mocked(GoogleSignin.hasPlayServices).mockRejectedValueOnce(error);
    expect(await run(SIGNED_OUT)).toEqual({ kind: 'signedOut', problem: 'failed' });
    expect(reportError).toHaveBeenCalledWith(expect.stringContaining('SHA-1'), error);
  });
});
