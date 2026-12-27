import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { Linking } from 'react-native';

import { askForCallerId } from '../callerId';

const mockRequest = jest.fn<() => Promise<boolean>>();
const mockStored = new Map<string, string>();

jest.mock('../../../../modules/phone-calls/src/PhoneCallsModule', () => ({
  __esModule: true,
  default: { requestScreeningRole: () => mockRequest() },
}));
jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: {
    getItemSync: (key: string) => mockStored.get(key) ?? null,
    setItemSync: (key: string, value: string) => mockStored.set(key, value),
    removeItemSync: (key: string) => mockStored.delete(key),
  },
}));

describe('askForCallerId', () => {
  const openSettings = jest.spyOn(Linking, 'sendIntent').mockResolvedValue();

  beforeEach(() => {
    jest.clearAllMocks();
    mockStored.clear();
  });

  it('opens the default apps once the question was turned down twice before', async () => {
    mockRequest.mockResolvedValue(false);
    await askForCallerId();
    await askForCallerId();
    expect(openSettings).not.toHaveBeenCalled();
    await askForCallerId();
    expect(openSettings).toHaveBeenCalledWith('android.settings.MANAGE_DEFAULT_APPS_SETTINGS');
  });

  it('starts over once the role is given', async () => {
    mockRequest.mockResolvedValueOnce(false).mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    await askForCallerId();
    await askForCallerId();
    expect(await askForCallerId()).toBe(true);
    mockRequest.mockResolvedValue(false);
    await askForCallerId();
    expect(openSettings).not.toHaveBeenCalled();
  });
});
