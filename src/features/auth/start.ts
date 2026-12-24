import { isAuthRetryableFetchError, type AuthError, type Session } from '@supabase/supabase-js';

/** A Google account the cloud let in: only the accounts in `app_users` reach the records. */
export type Access = { userId: string; email: string };

/** What the app shows on launch, from the stored session and the last account let in. */
export type Start =
  | { kind: 'signedOut' }
  /** `relogin`: the cloud ended the session, so the records stay but sync waits for a new sign-in (13.6). */
  | { kind: 'signedIn'; access: Access; recheck: boolean; relogin: boolean }
  | { kind: 'check'; session: Session };

export const startFrom = (session: Session | null, error: AuthError | null, access: Access | null): Start => {
  if (!session) {
    // Signing out forgets the account, so without one nobody is in.
    if (!access) return { kind: 'signedOut' };
    // No internet to renew an expired session: the session stays stored, so the last account let in goes on.
    // Any other way the session is gone, the cloud ended it: the records stay, and a sign-in renews it.
    const offline = error !== null && isAuthRetryableFetchError(error);
    return { kind: 'signedIn', access, recheck: false, relogin: !offline };
  }
  if (access?.userId === session.user.id) return { kind: 'signedIn', access, recheck: true, relogin: false };
  return { kind: 'check', session };
};
