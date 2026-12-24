import { describe, expect, it } from '@jest/globals';
import { AuthApiError, AuthRetryableFetchError, type Session } from '@supabase/supabase-js';

import { startFrom, type Access } from '../start';

const access: Access = { userId: 'user-1', email: 'admin@example.com' };

const sessionOf = (userId: string): Session => ({
  access_token: 'access',
  refresh_token: 'refresh',
  expires_in: 3600,
  token_type: 'bearer',
  user: { id: userId, app_metadata: {}, user_metadata: {}, aud: 'authenticated', created_at: '2026-12-24T10:00:00Z' },
});

const offline = new AuthRetryableFetchError('Network request failed', 0);
const refused = new AuthApiError('Invalid Refresh Token', 400, 'refresh_token_not_found');

describe('startFrom', () => {
  it('opens the sign-in screen with no session', () => {
    expect(startFrom(null, null, access)).toEqual({ kind: 'signedOut' });
  });

  it('opens the app for the account let in before, and asks the cloud again', () => {
    expect(startFrom(sessionOf('user-1'), null, access)).toEqual({ kind: 'signedIn', access, recheck: true });
  });

  it('asks the cloud first for an account it has not let in on this phone', () => {
    const session = sessionOf('user-2');
    expect(startFrom(session, null, access)).toEqual({ kind: 'check', session });
    expect(startFrom(session, null, null)).toEqual({ kind: 'check', session });
  });

  it('opens the app without internet when the session could not be renewed', () => {
    expect(startFrom(null, offline, access)).toEqual({ kind: 'signedIn', access, recheck: false });
  });

  it('opens the sign-in screen without internet when no account was let in', () => {
    expect(startFrom(null, offline, null)).toEqual({ kind: 'signedOut' });
  });

  it('opens the sign-in screen when the cloud refused to renew the session', () => {
    expect(startFrom(null, refused, access)).toEqual({ kind: 'signedOut' });
  });
});
