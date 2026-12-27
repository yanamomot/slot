import 'react-native-url-polyfill/auto';

import { createClient } from '@supabase/supabase-js';
import { deleteItemAsync, getItemAsync, setItemAsync } from 'expo-secure-store';
import { AppState } from 'react-native';

import { NETWORK_TIMEOUT_MS } from '@/config';

import { forgetServerClock, measureServerClock } from './serverClock';
import { fetchWithTimeout } from './timeout';

// The one client of the cloud (Supabase). Its URL and publishable key come from .env.local in development
// and from EAS env in builds; the publishable key is public by design, RLS decides what it may touch.
// The session (the tokens of the signed-in user) is kept in SecureStore, encrypted with a key of the
// Android keystore, like the key of the local database.

const required = (name: string, value: string | undefined): string => {
  if (!value) throw new Error(`${name} is not set: add it to .env.local, or to EAS env for a build`);
  return value;
};

// Expo inlines EXPO_PUBLIC_ variables only when each is written out in full.
const url = required('EXPO_PUBLIC_SUPABASE_URL', process.env.EXPO_PUBLIC_SUPABASE_URL);
const publishableKey = required(
  'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
);

/** Every request to the cloud goes through this, so none of them can hang for ever. */
export const networkFetch = fetchWithTimeout(
  measureServerClock((input, init) => fetch(input, init)),
  NETWORK_TIMEOUT_MS,
);

export const supabase = createClient(url, publishableKey, {
  global: { fetch: networkFetch },
  auth: {
    storage: { getItem: getItemAsync, setItem: setItemAsync, removeItem: deleteItemAsync },
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// The session is renewed only while the app is on screen (Supabase's advice for React Native); once,
// for the life of the app.
AppState.addEventListener('change', (state) => {
  // Away from the app the clock may have been set: what was measured before says nothing about it.
  if (state === 'active') forgetServerClock();
  const renewal = state === 'active' ? supabase.auth.startAutoRefresh() : supabase.auth.stopAutoRefresh();
  renewal.catch((error: unknown) => {
    console.error('Could not switch the session renewal', error);
  });
});

export const GOOGLE_WEB_CLIENT_ID = required(
  'EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID',
  process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
);
