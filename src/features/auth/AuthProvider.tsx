import {
  GoogleSignin,
  isCancelledResponse,
  isErrorWithCode,
  statusCodes,
} from '@react-native-google-signin/google-signin';
import { isAuthApiError, isAuthRetryableFetchError, type User } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { isCloudDownStatus } from '@/data/cloud/failure';
import { GOOGLE_WEB_CLIENT_ID, supabase } from '@/data/cloud/supabase';

import { CloudUnreachableError, forgetAccess, isListed, readAccess, saveAccess, type Unreachable } from './access';
import { startFrom, type Access } from './start';

/** Why the sign-in screen shows a banner: no internet for the first sign-in (13.2), the cloud answering
 * with an error (down, paused, overloaded), or an account the cloud does not know (13.3). */
export type SignInProblem = Unreachable | 'noAccess';

export type AuthState =
  | { kind: 'signedOut'; problem: SignInProblem | null }
  /** `welcome`: signed in just now, so the permissions (1.2) come before the app. `relogin`: the cloud
   * ended the session; the records stay on the phone and sync waits for a new sign-in (13.6). */
  | { kind: 'signedIn'; email: string; welcome: boolean; relogin: boolean };

type Auth = {
  state: AuthState;
  /** Google's account picker, then the cloud; also renews a session the cloud ended (13.6). A closed
   * picker changes nothing; never rejects. */
  signIn: () => Promise<void>;
  /** Ends the session on this phone. Wiping the records is the caller's (the account screen, after the
   * queue is empty). Resolves to whether it went through; a failure goes to the ErrorBoundary. */
  signOut: () => Promise<boolean>;
  /** The permissions (1.2) are done: on to the app. */
  finishWelcome: () => void;
};

// Google's status code for "no network" (CommonStatusCodes.NETWORK_ERROR), as the library passes it on.
const GOOGLE_NETWORK_ERROR = '7';

// The ID token Google gives must be meant for the web client, the one Supabase checks it against.
GoogleSignin.configure({ webClientId: GOOGLE_WEB_CLIENT_ID });

const AuthContext = createContext<Auth | null>(null);

const signedIn = (access: Access, welcome: boolean, relogin = false): AuthState => ({
  kind: 'signedIn',
  email: access.email,
  welcome,
  relogin,
});

const NO_PROBLEM: AuthState = { kind: 'signedOut', problem: null };

// Set while the app signs out itself, so its own SIGNED_OUT event is not taken for the cloud ending the session.
let leaving = false;

/** Leaves the cloud and Google on this phone, so the next sign-in asks which account. */
const leave = async () => {
  leaving = true;
  try {
    await leaveCloudAndGoogle();
  } finally {
    leaving = false;
  }
};

const leaveCloudAndGoogle = async () => {
  const { error } = await supabase.auth.signOut({ scope: 'local' });
  if (error) throw new Error(`Could not sign out of the cloud: ${error.message}`, { cause: error });
  await GoogleSignin.signOut();
  await forgetAccess();
};

const accessOf = (user: User): Access => {
  if (!user.email) throw new Error('The signed-in account has no e-mail');
  return { userId: user.id, email: user.email };
};

/** The cloud's answer for a signed-in account: in, or out with the no-access banner. */
const answer = async (access: Access, welcome: boolean): Promise<AuthState> => {
  if (!(await isListed(access.userId))) {
    await leave();
    return { kind: 'signedOut', problem: 'noAccess' };
  }
  await saveAccess(access);
  return signedIn(access, welcome);
};

const toError = (error: unknown) => (error instanceof Error ? error : new Error(String(error)));

/** No internet, or the cloud cannot answer now (down, paused, overloaded): the records on the phone stay
 * usable and the cloud is asked again later. Null for any other error. */
const unreachable = (error: unknown): Unreachable | null => {
  if (error instanceof CloudUnreachableError) return error.reason;
  // The auth client reports a request that got no response with status 0.
  if (isAuthRetryableFetchError(error)) return error.status === 0 ? 'offline' : 'cloudDown';
  if (isAuthApiError(error) && isCloudDownStatus(error.status)) return 'cloudDown';
  if (isErrorWithCode(error) && error.code === GOOGLE_NETWORK_ERROR) return 'offline';
  return null;
};

/** Who is signed in, for the gate in the root layout. Draws nothing until the stored session is read;
 * the splash covers that. An error it cannot handle goes to the ErrorBoundary. */
export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [state, setState] = useState<AuthState | null>(null);
  const [failure, setFailure] = useState<Error | null>(null);

  useEffect(() => {
    const open = async () => {
      const { data, error } = await supabase.auth.getSession();
      const start = startFrom(data.session, error, await readAccess());
      if (start.kind === 'signedOut') {
        await forgetAccess();
        setState(NO_PROBLEM);
      } else if (start.kind === 'signedIn') {
        setState(signedIn(start.access, false, start.relogin));
        // The account may have been taken off the list since: ask again, but keep working without internet.
        if (!start.recheck) return;
        try {
          setState(await answer(start.access, false));
        } catch (error) {
          if (!unreachable(error)) throw error;
          console.warn('Could not ask the cloud about access, the last answer stays', error);
        }
      } else {
        try {
          setState(await answer(accessOf(start.session.user), false));
        } catch (error) {
          const problem = unreachable(error);
          if (!problem) throw error;
          setState({ kind: 'signedOut', problem });
        }
      }
    };
    open().catch((error: unknown) => setFailure(toError(error)));

    // The cloud ended the session itself (a renewal was refused): the records stay, and the day asks for
    // a new sign-in (13.6). The account stays remembered, so a restart keeps it so.
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event !== 'SIGNED_OUT' || leaving) return;
      setState((current) => (current?.kind === 'signedIn' ? { ...current, relogin: true } : current));
    });
    return () => data.subscription.unsubscribe();
  }, []);

  if (failure) throw failure;
  if (!state) return null;

  const signIn = async () => {
    try {
      await GoogleSignin.hasPlayServices();
      const response = await GoogleSignin.signIn();
      if (isCancelledResponse(response)) return;
      const { idToken } = response.data;
      if (!idToken) throw new Error('Google gave no ID token: check the web client ID');
      const { data, error } = await supabase.auth.signInWithIdToken({ provider: 'google', token: idToken });
      // New accounts cannot sign up (Supabase Auth settings), so an account the cloud has never seen is
      // turned back here, before `app_users` is asked.
      if (isAuthApiError(error) && error.code === 'signup_disabled') {
        await GoogleSignin.signOut();
        setState({ kind: 'signedOut', problem: 'noAccess' });
        return;
      }
      if (error) throw error;
      // After the cloud ended a session the permissions are given already: straight back to the records.
      setState(await answer(accessOf(data.user), state.kind === 'signedOut'));
    } catch (error) {
      // A second tap while the picker is open.
      if (isErrorWithCode(error) && error.code === statusCodes.IN_PROGRESS) return;
      const problem = unreachable(error);
      // A renewal (13.6) keeps the records on screen with its banner; only a first sign-in shows a banner here.
      if (problem) setState((current) => (current?.kind === 'signedIn' ? current : { kind: 'signedOut', problem }));
      // A tap's error does not reach the ErrorBoundary by itself: the next draw throws it.
      else setFailure(toError(error));
    }
  };

  const auth: Auth = {
    state,
    signIn,
    signOut: async () => {
      try {
        await leave();
        setState(NO_PROBLEM);
        return true;
      } catch (error) {
        setFailure(toError(error));
        return false;
      }
    },
    finishWelcome: () =>
      setState((current) => (current?.kind === 'signedIn' ? { ...current, welcome: false } : current)),
  };

  return <AuthContext value={auth}>{children}</AuthContext>;
};

export const useAuth = () => {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('useAuth must be used inside AuthProvider');
  return auth;
};

/** The e-mail of the signed-in account; null only while a screen leaves after a sign-out. */
export const useSignedInEmail = (): string | null => {
  const { state } = useAuth();
  return state.kind === 'signedIn' ? state.email : null;
};
