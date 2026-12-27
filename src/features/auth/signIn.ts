import {
  GoogleSignin,
  isCancelledResponse,
  isErrorWithCode,
  statusCodes,
} from '@react-native-google-signin/google-signin';
import { isAuthApiError } from '@supabase/supabase-js';

import { supabase } from '@/data/cloud/supabase';
import { reportError } from '@/features/crashes/reportProblem';

import { isListed, unreachable } from './access';
import { dropSession } from './leave';
import { accessOf, answer, type AuthState, type SignInProblem } from './open';

// Google's status code for a client that is set up wrong (CommonStatusCodes.DEVELOPER_ERROR).
const GOOGLE_DEVELOPER_ERROR = '10';

/** What a tap on "Увійти через Google" leads to, applied to the state of the moment. */
export type AuthUpdate = (current: AuthState) => AuthState;

/** A sign-in that did not go through. A renewal (13.6) keeps the records on screen and says why in its
 * banner; only a first sign-in stays on the sign-in screen. */
const notSignedIn =
  (problem: SignInProblem): AuthUpdate =>
  (current) =>
    current.kind === 'signedIn' ? { ...current, signInProblem: problem } : { kind: 'signedOut', problem };

/**
 * Signs in with Google's account picker. `renewal`: the records are on screen and the cloud ended the
 * session. `claim` marks this sign-in as the latest change and says later whether it still is. Null
 * when nothing changes. It never rejects: nothing about a tap takes the records off the screen.
 */
export const signInWithGoogle = async (renewal: boolean, claim: () => () => boolean): Promise<AuthUpdate | null> => {
  try {
    await GoogleSignin.hasPlayServices();
    const response = await GoogleSignin.signIn();
    if (isCancelledResponse(response)) return null;
    const { idToken } = response.data;
    if (!idToken) throw new Error('Google gave no ID token: check the web client ID and the SHA-1 of the signing key');
    const isCurrent = claim();
    const { data, error } = await supabase.auth.signInWithIdToken({ provider: 'google', token: idToken });
    // New accounts cannot sign up (Supabase Auth settings), so an account the cloud has never seen is
    // turned back here, before `app_users` is asked.
    if (isAuthApiError(error) && error.code === 'signup_disabled') {
      await GoogleSignin.signOut();
      return notSignedIn('noAccess');
    }
    if (error) throw error;
    const access = accessOf(data.user);
    // Another account picked for a renewal: the records and their account stay.
    if (renewal && !(await isListed(access.userId))) {
      if (!isCurrent()) return null;
      await dropSession();
      return notSignedIn('noAccess');
    }
    // After the cloud ended a session the permissions are given already: straight back to the records.
    const next = await answer(access, !renewal, isCurrent);
    return next && (() => next);
  } catch (error) {
    // A second tap while the picker is open.
    if (isErrorWithCode(error) && error.code === statusCodes.IN_PROGRESS) return null;
    const problem = unreachable(error);
    if (problem) return notSignedIn(problem);
    const misconfigured = isErrorWithCode(error) && error.code === GOOGLE_DEVELOPER_ERROR;
    reportError(
      misconfigured
        ? 'Google sign-in is misconfigured: check the SHA-1 of the signing key and the web client ID'
        : 'Could not sign in',
      error,
    );
    return notSignedIn('failed');
  }
};
