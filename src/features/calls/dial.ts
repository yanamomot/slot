import { Linking } from 'react-native';

/** Opens the phone's dialer with the number; the call itself is the user's. */
export const dial = (phoneE164: string): void => {
  Linking.openURL(`tel:${phoneE164}`).catch((error: unknown) => {
    console.error('Could not open the dialer', error);
  });
};
