import { Linking } from 'react-native';

import { reportError } from '@/features/crashes/reportProblem';

/** Android's own screen of date and time; the app's settings, from where the phone's are reached, if the
 * phone does not open it. */
export const openDateSettings = async (): Promise<void> => {
  try {
    await Linking.sendIntent('android.settings.DATE_SETTINGS');
  } catch (error: unknown) {
    reportError('Could not open the date and time settings', error);
    await Linking.openSettings().catch((fallback: unknown) => {
      reportError('Could not open the settings', fallback);
    });
  }
};
