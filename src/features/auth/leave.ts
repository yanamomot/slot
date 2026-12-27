import { GoogleSignin } from '@react-native-google-signin/google-signin';

import { supabase } from '@/data/cloud/supabase';
import { reportError } from '@/features/crashes/reportProblem';

import { forgetAccess, unreachable } from './access';

// Set while the app signs out itself, so its own SIGNED_OUT event is not taken for the cloud ending the session.
let leaving = false;

export const isLeaving = (): boolean => leaving;

const leaveCloudAndGoogle = async () => {
  // With `local` the client takes the session off the phone whatever the network does; an error only says
  // that the cloud was not told, so it never stops the sign-out.
  const { error } = await supabase.auth.signOut({ scope: 'local' });
  if (error) {
    if (unreachable(error)) console.warn('Signed out on the phone; the cloud could not be told', error);
    else reportError('The cloud answered a sign-out with an error', error);
  }
  await GoogleSignin.signOut();
  await forgetAccess();
};

/** Leaves the cloud and Google on this phone, with or without internet, so the next sign-in asks which
 * account. */
export const leave = async () => {
  leaving = true;
  try {
    await leaveCloudAndGoogle();
  } finally {
    leaving = false;
  }
};
