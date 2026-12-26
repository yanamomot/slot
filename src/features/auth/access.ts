import { deleteItemAsync, getItemAsync, setItemAsync } from 'expo-secure-store';

import { isCloudDownStatus } from '@/data/cloud/failure';
import { supabase } from '@/data/cloud/supabase';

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

export const readAccess = async (): Promise<Access | null> => {
  const stored = await getItemAsync(ACCESS_KEY);
  if (stored === null) return null;
  const value: unknown = JSON.parse(stored);
  if (!isAccess(value)) throw new Error('The stored cloud access has a wrong format');
  return value;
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
