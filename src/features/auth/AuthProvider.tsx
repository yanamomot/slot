import {
  GoogleSignin,
  isCancelledResponse,
  isErrorWithCode,
  statusCodes,
} from '@react-native-google-signin/google-signin';
import { isAuthApiError } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

import { GOOGLE_WEB_CLIENT_ID, supabase } from '@/data/cloud/supabase';

import { unreachable } from './access';
import { isLeaving, leave } from './leave';
import { accessOf, answer, NO_PROBLEM, openSession, type AuthState } from './open';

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

// The ID token Google gives must be meant for the web client, the one Supabase checks it against.
GoogleSignin.configure({ webClientId: GOOGLE_WEB_CLIENT_ID });

// Google's status code for a client that is set up wrong (CommonStatusCodes.DEVELOPER_ERROR).
const GOOGLE_DEVELOPER_ERROR = '10';

const AuthContext = createContext<Auth | null>(null);

const toError = (error: unknown) => (error instanceof Error ? error : new Error(String(error)));

/** Who is signed in, for the gate in the root layout. Draws nothing until the stored account is read, or,
 * with none, the cloud has answered; the splash covers that. An error it cannot handle goes to the
 * ErrorBoundary. */
export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [state, setState] = useState<AuthState | null>(null);
  const [failure, setFailure] = useState<Error | null>(null);
  // Counts the sign-ins and sign-outs, so a late answer of the cloud never undoes one.
  const changes = useRef(0);

  useEffect(() => {
    const atStart = changes.current;
    openSession(setState, () => changes.current === atStart).catch((error: unknown) => setFailure(toError(error)));

    // The cloud ended the session itself (a renewal was refused): the records stay, and the day asks for
    // a new sign-in (13.6). The account stays remembered, so a restart keeps it so.
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event !== 'SIGNED_OUT' || isLeaving()) return;
      setState((current) => (current?.kind === 'signedIn' ? { ...current, relogin: true } : current));
    });
    return () => {
      changes.current += 1;
      data.subscription.unsubscribe();
    };
  }, []);

  if (failure) throw failure;
  if (!state) return null;

  const signIn = async () => {
    try {
      await GoogleSignin.hasPlayServices();
      const response = await GoogleSignin.signIn();
      if (isCancelledResponse(response)) return;
      const { idToken } = response.data;
      if (!idToken)
        throw new Error('Google gave no ID token: check the web client ID and the SHA-1 of the signing key');
      const change = (changes.current += 1);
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
      const next = await answer(accessOf(data.user), state.kind === 'signedOut', () => changes.current === change);
      if (next) setState(next);
    } catch (error) {
      // A second tap while the picker is open.
      if (isErrorWithCode(error) && error.code === statusCodes.IN_PROGRESS) return;
      if (isErrorWithCode(error) && error.code === GOOGLE_DEVELOPER_ERROR) {
        setFailure(
          new Error('Google sign-in is misconfigured: check the SHA-1 of the signing key and the web client ID', {
            cause: error,
          }),
        );
        return;
      }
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
      changes.current += 1;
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
