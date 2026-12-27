import type { User } from '@supabase/supabase-js';

import { supabase } from '@/data/cloud/supabase';
import { reportError } from '@/features/crashes/reportProblem';

import { forgetAccess, isListed, readAccess, saveAccess, unreachable, type Unreachable } from './access';
import { leave } from './leave';
import { startFrom, type Access } from './start';

/** Why the sign-in screen shows a banner: no internet for the first sign-in (13.2), the cloud answering
 * with an error (down, paused, overloaded), or an account the cloud does not know (13.3). */
export type SignInProblem = Unreachable | 'noAccess' | 'failed';

export type AuthState =
  | { kind: 'signedOut'; problem: SignInProblem | null }
  /** `welcome`: signed in just now, so the permissions (1.2) come before the app. `relogin`: the cloud
   * ended the session; the records stay on the phone and sync waits for a new sign-in (13.6). */
  | {
      kind: 'signedIn';
      email: string;
      welcome: boolean;
      relogin: boolean;
      /** Why the last new sign-in (13.6) did not go through; the banner says so. */
      signInProblem?: SignInProblem;
    };

export const NO_PROBLEM: AuthState = { kind: 'signedOut', problem: null };

const signedIn = (access: Access, welcome: boolean, relogin = false): AuthState => ({
  kind: 'signedIn',
  email: access.email,
  welcome,
  relogin,
});

export const accessOf = (user: User): Access => {
  if (!user.email) throw new Error('The signed-in account has no e-mail');
  return { userId: user.id, email: user.email };
};

/**
 * The cloud's answer for a signed-in account: in, or out with the no-access banner. Null when someone
 * signed in or out while the cloud was asked (`isCurrent`): the answer no longer applies.
 */
export const answer = async (access: Access, welcome: boolean, isCurrent: () => boolean): Promise<AuthState | null> => {
  const listed = await isListed(access.userId);
  if (!isCurrent()) return null;
  if (!listed) {
    await leave();
    return { kind: 'signedOut', problem: 'noAccess' };
  }
  await saveAccess(access);
  return signedIn(access, welcome);
};

/**
 * Who is signed in at launch. A phone with a remembered account opens on its records at once: renewing
 * an expired session takes up to half a minute without internet, so the cloud is asked behind the app,
 * and its answer is shown when it comes. Only a phone with no account waits for it.
 */
export const openSession = async (show: (state: AuthState) => void, isCurrent: () => boolean): Promise<void> => {
  const stored = await readAccess();
  if (stored && isCurrent()) show(signedIn(stored, false));
  const { data, error } = await supabase.auth.getSession();
  if (!isCurrent()) return;
  const start = startFrom(data.session, error, stored);
  if (start.kind === 'signedOut') {
    await forgetAccess();
    show(NO_PROBLEM);
    return;
  }
  if (start.kind === 'signedIn') {
    show(signedIn(start.access, false, start.relogin));
    // The account may have been taken off the list since: ask again, but keep working without internet.
    if (!start.recheck) return;
    try {
      const next = await answer(start.access, false, isCurrent);
      if (next) show(next);
    } catch (failure) {
      // The records are on the phone and on screen: no answer of the cloud, a refused one either, takes
      // them away. The next start asks again.
      if (unreachable(failure)) console.warn('Could not ask the cloud about access, the last answer stays', failure);
      else reportError('Could not ask the cloud about access, the last answer stays', failure);
    }
    return;
  }
  try {
    const next = await answer(accessOf(start.session.user), false, isCurrent);
    if (next) show(next);
  } catch (failure) {
    const problem = unreachable(failure);
    if (!problem) throw failure;
    if (isCurrent()) show({ kind: 'signedOut', problem });
  }
};
