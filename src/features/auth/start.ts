import { isAuthRetryableFetchError, type AuthError, type Session } from '@supabase/supabase-js';

/** A Google account the cloud let in: only the accounts in `app_users` reach the records. */
export type Access = { userId: string; email: string };

/** What the app shows on launch, from the stored session and the last account let in. */
export type Start =
  { kind: 'signedOut' } | { kind: 'signedIn'; access: Access; recheck: boolean } | { kind: 'check'; session: Session };

export const startFrom = (session: Session | null, error: AuthError | null, access: Access | null): Start => {
  // No internet to renew an expired session: the session stays stored, so the last account let in goes on.
  if (!session && error && isAuthRetryableFetchError(error)) {
    return access ? { kind: 'signedIn', access, recheck: false } : { kind: 'signedOut' };
  }
  if (!session) return { kind: 'signedOut' };
  if (access?.userId === session.user.id) return { kind: 'signedIn', access, recheck: true };
  return { kind: 'check', session };
};
