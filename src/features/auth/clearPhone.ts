import Storage from 'expo-sqlite/kv-store';

import { reportError } from '@/features/crashes/reportProblem';

// After a sign-out the records leave the phone (docs: behavior). The session ends first, so the wipe can
// fail with nobody signed in: a mark kept on the phone says the wipe is still owed, so the sign-in screen
// offers it again, also after a restart, until it goes through. The mark holds no data.

const KEY = 'wipe-after-sign-out';

/** Before the session ends. Throws when the mark cannot be kept: then the sign-out does not start. */
export const markWipeOwed = (): void => Storage.setItemSync(KEY, 'yes');

/** Whether a wipe is owed; a mark that cannot be read is reported and taken as none. */
export const isWipeOwed = (): boolean => {
  try {
    return Storage.getItemSync(KEY) !== null;
  } catch (error) {
    reportError('Could not read whether the records are still to leave the phone', error);
    return false;
  }
};

/** A sign-in again: the records are hers to use, nothing is owed. */
export const forgetWipeOwed = (): void => {
  try {
    Storage.removeItemSync(KEY);
  } catch (error) {
    reportError('Could not forget that the records were to leave the phone', error);
  }
};

/** A sign-out she asked for: the records leave the phone after it. The mark comes first and throws when it
 * cannot be kept, so the session does not end with the records staying behind. */
export const signOutOwingWipe = async (signOut: () => Promise<boolean>): Promise<void> => {
  markWipeOwed();
  if (!(await signOut())) forgetWipeOwed();
};

type Steps = {
  /** Takes the records off the phone; rejects when it cannot. */
  wipe: () => Promise<void>;
  /** What else of the session goes, wiped or not: the time of the last sync, the list of whom to call. */
  forgetSession: () => void;
};

/** Takes the records off the phone after a sign-out. Resolves to whether they went; a failure is reported,
 * and the mark stays for the next try. */
export const clearPhone = async ({ wipe, forgetSession }: Steps): Promise<boolean> => {
  try {
    await wipe();
    forgetWipeOwed();
    return true;
  } catch (error) {
    reportError('Could not take the records off the phone after a sign-out', error);
    return false;
  } finally {
    forgetSession();
  }
};
