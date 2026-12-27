import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { AuthApiError, AuthRetryableFetchError, type AuthError, type Session } from '@supabase/supabase-js';

import { reportError } from '@/features/crashes/reportProblem';

import { forgetAccess, isListed, readAccess, saveAccess } from '../access';
import { leave } from '../leave';
import { openSession, type AuthState } from '../open';
import type { Access } from '../start';

type SessionAnswer = { data: { session: Session | null }; error: AuthError | null };

const mockGetSession = jest.fn<() => Promise<SessionAnswer>>();

jest.mock('@/data/cloud/supabase', () => ({ supabase: { auth: { getSession: () => mockGetSession() } } }));
jest.mock('@/features/crashes/reportProblem', () => ({ reportError: jest.fn() }));
jest.mock('../leave', () => ({ leave: jest.fn() }));
jest.mock('../access', () => ({
  forgetAccess: jest.fn(),
  isListed: jest.fn(),
  readAccess: jest.fn(),
  saveAccess: jest.fn(),
  unreachable: (error: unknown) => (error instanceof TypeError ? 'offline' : null),
}));

const ACCESS: Access = { userId: 'user-1', email: 'test@example.com' };
const SESSION: Session = {
  access_token: 'a',
  refresh_token: 'r',
  token_type: 'bearer',
  expires_in: 3600,
  user: { id: ACCESS.userId, email: ACCESS.email, app_metadata: {}, user_metadata: {}, aud: '', created_at: '' },
};
const IN: AuthState = { kind: 'signedIn', email: ACCESS.email, welcome: false, relogin: false };
const offline = () => new AuthRetryableFetchError('Network request failed', 0);
const gets = (session: Session | null, error: AuthError | null = null) =>
  mockGetSession.mockResolvedValue({ data: { session }, error });

describe('openSession', () => {
  let shown: AuthState[];
  let current: boolean;
  const open = () =>
    openSession(
      (state) => shown.push(state),
      () => current,
    );

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    jest.mocked(readAccess).mockResolvedValue(ACCESS);
    jest.mocked(isListed).mockResolvedValue(true);
    shown = [];
    current = true;
  });

  it('opens on the remembered account before the session is renewed', async () => {
    let renew: (answer: SessionAnswer) => void = () => {};
    mockGetSession.mockReturnValue(new Promise((resolve) => (renew = resolve)));
    const opened = open();
    await new Promise(process.nextTick);
    expect(shown).toEqual([IN]);
    renew({ data: { session: null }, error: offline() });
    await opened;
    expect(shown).toEqual([IN, IN]);
  });

  it('asks for a new sign-in when the cloud turns out to have ended the session', async () => {
    gets(null, new AuthApiError('Invalid Refresh Token', 400, 'refresh_token_not_found'));
    await open();
    expect(shown.at(-1)).toEqual({ ...IN, relogin: true });
  });

  it('asks about access again, and signs out an account taken off the list', async () => {
    gets(SESSION);
    jest.mocked(isListed).mockResolvedValue(false);
    await open();
    expect(leave).toHaveBeenCalled();
    expect(shown.at(-1)).toEqual({ kind: 'signedOut', problem: 'noAccess' });
  });

  it('keeps the last answer when the cloud cannot be asked', async () => {
    gets(SESSION);
    jest.mocked(isListed).mockRejectedValue(new TypeError('Network request failed'));
    await open();
    expect(shown.at(-1)).toEqual(IN);
  });

  it('keeps the last answer and reports it when the cloud refuses the question', async () => {
    gets(SESSION);
    const refused = new Error('Could not check access: JWT signature is invalid');
    jest.mocked(isListed).mockRejectedValue(refused);
    await open();
    expect(shown.at(-1)).toEqual(IN);
    expect(reportError).toHaveBeenCalledWith(expect.any(String), refused);
    expect(leave).not.toHaveBeenCalled();
  });

  it('drops an answer that comes after a sign-out, and saves nothing', async () => {
    gets(SESSION);
    jest.mocked(isListed).mockImplementation(async () => {
      current = false;
      return true;
    });
    await open();
    expect(shown).toEqual([IN, IN]);
    expect(saveAccess).not.toHaveBeenCalled();
  });

  it('shows nothing more when someone signed out while the session was renewed', async () => {
    mockGetSession.mockImplementation(async () => {
      current = false;
      return { data: { session: null }, error: null };
    });
    await open();
    expect(shown).toEqual([IN]);
  });

  it('waits for the cloud with no remembered account, and shows why it cannot sign in', async () => {
    jest.mocked(readAccess).mockResolvedValue(null);
    gets(SESSION);
    jest.mocked(isListed).mockRejectedValue(new TypeError('Network request failed'));
    await open();
    expect(shown).toEqual([{ kind: 'signedOut', problem: 'offline' }]);
  });

  it('is signed out with neither a session nor an account', async () => {
    jest.mocked(readAccess).mockResolvedValue(null);
    gets(null);
    await open();
    expect(forgetAccess).toHaveBeenCalled();
    expect(shown).toEqual([{ kind: 'signedOut', problem: null }]);
  });
});
