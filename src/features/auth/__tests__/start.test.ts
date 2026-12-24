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
  it('opens the sign-in screen when nobody was let in', () => {
    expect(startFrom(null, null, null)).toEqual({ kind: 'signedOut' });
  });

  it('opens the app for the account let in before, and asks the cloud again', () => {
    expect(startFrom(sessionOf('user-1'), null, access)).toEqual({
      kind: 'signedIn',
      access,
      recheck: true,
      relogin: false,
    });
  });

  it('asks the cloud first for an account it has not let in on this phone', () => {
    const session = sessionOf('user-2');
    expect(startFrom(session, null, access)).toEqual({ kind: 'check', session });
    expect(startFrom(session, null, null)).toEqual({ kind: 'check', session });
  });

  it('opens the app without internet when the session could not be renewed', () => {
    expect(startFrom(null, offline, access)).toEqual({ kind: 'signedIn', access, recheck: false, relogin: false });
  });

  it('opens the sign-in screen without internet when no account was let in', () => {
    expect(startFrom(null, offline, null)).toEqual({ kind: 'signedOut' });
  });

  it('keeps the records and asks for a new sign-in when the cloud ended the session (13.6)', () => {
    expect(startFrom(null, refused, access)).toEqual({ kind: 'signedIn', access, recheck: false, relogin: true });
    expect(startFrom(null, null, access)).toEqual({ kind: 'signedIn', access, recheck: false, relogin: true });
  });
});
