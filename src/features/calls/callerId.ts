import Storage from 'expo-sqlite/kv-store';
import { Linking } from 'react-native';

import { CALLER_ID_REFUSALS_BEFORE_SETTINGS } from '@/config';
import PhoneCalls from '@modules/phone-calls/src/PhoneCallsModule';

const REFUSALS_KEY = 'caller-id-refusals';
const DEFAULT_APPS_SETTINGS = 'android.settings.MANAGE_DEFAULT_APPS_SETTINGS';

export const askForCallerId = async (): Promise<boolean> => {
  if (await PhoneCalls.requestScreeningRole()) {
    Storage.removeItemSync(REFUSALS_KEY);
    return true;
  }
  const refusals = Number(Storage.getItemSync(REFUSALS_KEY) ?? 0);
  Storage.setItemSync(REFUSALS_KEY, String(refusals + 1));
  if (refusals >= CALLER_ID_REFUSALS_BEFORE_SETTINGS) await Linking.sendIntent(DEFAULT_APPS_SETTINGS);
  return false;
};
