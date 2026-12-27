import Storage from 'expo-sqlite/kv-store';
import { Linking } from 'react-native';

import PhoneCalls from '../../../modules/phone-calls/src/PhoneCallsModule';

// Android stops showing the role question once she has turned it down with "don't ask again", and gives no
// way to tell: the button would do nothing. After two refusals a further one opens the phone's list of
// default apps, where caller ID can be switched on by hand.

const REFUSALS_KEY = 'caller-id-refusals';
const REFUSALS_BEFORE_SETTINGS = 2;
const DEFAULT_APPS_SETTINGS = 'android.settings.MANAGE_DEFAULT_APPS_SETTINGS';

export const askForCallerId = async (): Promise<boolean> => {
  if (await PhoneCalls.requestScreeningRole()) {
    Storage.removeItemSync(REFUSALS_KEY);
    return true;
  }
  const refusals = Number(Storage.getItemSync(REFUSALS_KEY) ?? 0);
  Storage.setItemSync(REFUSALS_KEY, String(refusals + 1));
  if (refusals >= REFUSALS_BEFORE_SETTINGS) await Linking.sendIntent(DEFAULT_APPS_SETTINGS);
  return false;
};
