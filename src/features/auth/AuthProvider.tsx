import { GoogleSignin } from '@react-native-google-signin/google-signin';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

import { GOOGLE_WEB_CLIENT_ID, supabase } from '@/data/cloud/supabase';

import { isLeaving, leave } from './leave';
import { NO_PROBLEM, openSession, type AuthState } from './open';
import { signInWithGoogle } from './signIn';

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
    const update = await signInWithGoogle(state.kind === 'signedIn', () => {
      const change = (changes.current += 1);
      return () => changes.current === change;
    });
    if (update) setState((current) => current && update(current));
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
