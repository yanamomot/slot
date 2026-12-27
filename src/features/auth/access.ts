import { isErrorWithCode } from '@react-native-google-signin/google-signin';
import { isAuthApiError, isAuthRetryableFetchError } from '@supabase/supabase-js';
import { deleteItemAsync, getItemAsync, setItemAsync } from 'expo-secure-store';

import { isCloudDownStatus } from '@/data/cloud/failure';
import { supabase } from '@/data/cloud/supabase';
import { reportError } from '@/features/crashes/reportProblem';

import type { Access } from './start';

// The last account the cloud let in, so the app opens without internet (the cloud is asked again once
// it is reachable). Kept in the Android keystore next to the session.
const ACCESS_KEY = 'cloud-access';

const isAccess = (value: unknown): value is Access =>
  typeof value === 'object' &&
  value !== null &&
  'userId' in value &&
  typeof value.userId === 'string' &&
  'email' in value &&
  typeof value.email === 'string';

const parseAccess = (stored: string): Access => {
  const value: unknown = JSON.parse(stored);
  if (!isAccess(value)) throw new Error('The stored cloud access has a wrong format');
  return value;
};

/** The remembered account, or null. A broken one is dropped, or every start would fail on it: the cloud
 * is asked again, as on a first sign-in. */
export const readAccess = async (): Promise<Access | null> => {
  const stored = await getItemAsync(ACCESS_KEY);
  if (stored === null) return null;
  try {
    return parseAccess(stored);
  } catch (error) {
    reportError('The stored cloud access is broken', error);
    await deleteItemAsync(ACCESS_KEY);
    return null;
  }
};

export const saveAccess = (access: Access) => setItemAsync(ACCESS_KEY, JSON.stringify(access));

export const forgetAccess = () => deleteItemAsync(ACCESS_KEY);

/** Why the cloud gave no usable answer: no internet on the phone, or the cloud is down, paused or overloaded. */
export type Unreachable = 'offline' | 'cloudDown';

export class CloudUnreachableError extends Error {
  override name = 'CloudUnreachableError';

  constructor(
    readonly reason: Unreachable,
    message: string,
    options?: ErrorOptions,
  ) {
    super(message, options);
  }
}

// Google's status code for "no network" (CommonStatusCodes.NETWORK_ERROR), as the library passes it on.
const GOOGLE_NETWORK_ERROR = '7';

/** No internet, or the cloud cannot answer now (down, paused, overloaded): the records on the phone stay
 * usable and the cloud is asked again later. Null for any other error. */
export const unreachable = (error: unknown): Unreachable | null => {
  if (error instanceof CloudUnreachableError) return error.reason;
  // The auth client reports a request that got no response with status 0.
  if (isAuthRetryableFetchError(error)) return error.status === 0 ? 'offline' : 'cloudDown';
  if (isAuthApiError(error) && isCloudDownStatus(error.status)) return 'cloudDown';
  if (isErrorWithCode(error) && error.code === GOOGLE_NETWORK_ERROR) return 'offline';
  return null;
};

/** Whether the signed-in account is in `app_users`. RLS shows a user only their own row, so no row
 * means no access. */
export const isListed = async (userId: string): Promise<boolean> => {
  const { data, error, status } = await supabase
    .from('app_users')
    .select('user_id')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) {
    const message = `Could not check access: ${error.message}`;
    // The client reports a request that got no response with status 0.
    if (status === 0) throw new CloudUnreachableError('offline', message, { cause: error });
    if (isCloudDownStatus(status)) throw new CloudUnreachableError('cloudDown', message, { cause: error });
    throw new Error(message, { cause: error });
  }
  return data !== null;
};
