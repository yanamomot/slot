import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { Linking } from 'react-native';

import { reportError } from '@/features/crashes/reportProblem';

import { openDateSettings } from '../openDateSettings';

jest.mock('@/features/crashes/reportProblem', () => ({ reportError: jest.fn() }));

describe('openDateSettings', () => {
  const sendIntent = jest.spyOn(Linking, 'sendIntent');
  const openSettings = jest.spyOn(Linking, 'openSettings');

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('opens the date and time settings of Android', async () => {
    sendIntent.mockResolvedValue(undefined);
    await openDateSettings();
    expect(sendIntent).toHaveBeenCalledWith('android.settings.DATE_SETTINGS');
    expect(openSettings).not.toHaveBeenCalled();
    expect(reportError).not.toHaveBeenCalled();
  });

  it('reports the failure and opens the settings of the app instead', async () => {
    const refused = new Error('no activity');
    sendIntent.mockRejectedValue(refused);
    openSettings.mockResolvedValue(undefined);
    await openDateSettings();
    expect(openSettings).toHaveBeenCalledTimes(1);
    expect(reportError).toHaveBeenCalledWith('Could not open the date and time settings', refused);
  });

  it('reports both failures without rejecting', async () => {
    const refused = new Error('no settings');
    sendIntent.mockRejectedValue(new Error('no activity'));
    openSettings.mockRejectedValue(refused);
    await expect(openDateSettings()).resolves.toBeUndefined();
    expect(reportError).toHaveBeenLastCalledWith('Could not open the settings', refused);
  });
});
