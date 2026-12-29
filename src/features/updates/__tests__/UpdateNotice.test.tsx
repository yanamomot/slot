import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import Storage from 'expo-sqlite/kv-store';

import type { QueuedCount } from '@/data/queue';
import type { SyncStatus } from '@/features/sync/runner';
import { appUnderTest, demoDatabase } from '@/testing/app.testing';

import { downloadApk, openInstaller } from '../installApk';
import { UpdateNotice } from '../UpdateNotice';

// The sync as the notice reads it; a test changes it and draws the notice again, as a sync would.
const mockSync: { queued: QueuedCount; status: SyncStatus } = {
  queued: { pending: 0, refused: 0 },
  status: { running: false, problem: null, detail: null, problemSince: null, lastSyncedAt: null },
};
jest.mock('@/features/sync/SyncProvider', () => ({ useSync: () => mockSync }));
jest.mock('@/data/cloud/client', () => ({}));
jest.mock('expo-application', () => ({ nativeBuildVersion: '4' }));
jest.mock('@/data/cloud/releases', () => ({
  latestRelease: async () => ({ versionCode: 5, apk: 'slot-5.apk' }),
  apkLink: async () => 'https://example.com/slot-5.apk',
}));
jest.mock('../installApk', () => ({
  deleteDownloadedApks: jest.fn(),
  downloadApk: jest.fn(async () => ({ uri: 'file:///slot-5.apk' })),
  openInstaller: jest.fn(async () => undefined),
}));
jest.mock('@/features/crashes/reportProblem', () => ({ reportError: jest.fn() }));

const download = jest.mocked(downloadApk);

beforeEach(() => {
  jest.restoreAllMocks();
  jest.clearAllMocks();
  mockSync.queued = { pending: 0, refused: 0 };
  mockSync.status = { ...mockSync.status, problem: null };
});

/** As after the first update: the note on installs was shown once and is not shown again. */
const explainedBefore = () => {
  jest.spyOn(Storage, 'getItemSync').mockReturnValue('yes');
};

const showNotice = async () => {
  const { wrapper } = appUnderTest(await demoDatabase());
  const drawn = await render(<UpdateNotice />, { wrapper });
  await screen.findByText('Є нова версія застосунку');
  return drawn;
};

describe('the offer of a new version', () => {
  it('explains the first install, then downloads once and opens the installer', async () => {
    await showNotice();

    await fireEvent.press(screen.getByText('Оновити'));
    expect(await screen.findByText('Android попросить дозволити встановлення з цього застосунку')).toBeOnTheScreen();
    expect(download).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByText('Продовжити'));

    expect(download).toHaveBeenCalledTimes(1);
    expect(openInstaller).toHaveBeenCalledTimes(1);
  });

  it('waits while changes are not in the cloud, and starts by itself once they are', async () => {
    mockSync.queued = { pending: 2, refused: 0 };
    const drawn = await showNotice();

    await fireEvent.press(screen.getByText('Оновити'));
    expect(await screen.findByText(/^Спершу дочекайтеся/)).toBeOnTheScreen();
    expect(download).not.toHaveBeenCalled();

    mockSync.queued = { pending: 0, refused: 0 };
    await drawn.rerender(<UpdateNotice />);
    await fireEvent.press(await screen.findByText('Продовжити'));
    expect(download).toHaveBeenCalledTimes(1);
  });

  it('does not wait for changes the cloud refused', async () => {
    mockSync.queued = { pending: 1, refused: 1 };
    await showNotice();

    await fireEvent.press(screen.getByText('Оновити'));

    expect(await screen.findByText('Продовжити')).toBeOnTheScreen();
  });

  it('offers to update at once while the cloud refuses the waiting changes', async () => {
    mockSync.queued = { pending: 2, refused: 0 };
    mockSync.status = { ...mockSync.status, problem: 'failed' };
    await showNotice();

    await fireEvent.press(screen.getByText('Оновити'));

    expect(await screen.findByText('Оновити зараз')).toBeOnTheScreen();
  });

  it('starts nothing after "Пізніше" during the wait, even once the changes are sent', async () => {
    mockSync.queued = { pending: 2, refused: 0 };
    const drawn = await showNotice();
    await fireEvent.press(screen.getByText('Оновити'));
    await fireEvent.press(await screen.findByText('Пізніше'));

    mockSync.queued = { pending: 0, refused: 0 };
    await drawn.rerender(<UpdateNotice />);

    expect(screen.queryByText('Продовжити')).toBeNull();
    expect(screen.queryByText('Є нова версія застосунку')).toBeNull();
    expect(download).not.toHaveBeenCalled();
  });

  it('says the download failed and keeps "Оновити" for another go', async () => {
    download.mockRejectedValueOnce(new Error('stalled'));
    await showNotice();

    await fireEvent.press(screen.getByText('Оновити'));
    await fireEvent.press(await screen.findByText('Продовжити'));

    expect(await screen.findByText(/^Не вдалося завантажити оновлення/)).toBeOnTheScreen();
    expect(screen.getByText('Оновити')).toBeOnTheScreen();
  });
});

// Not tested here: the guard against a second download (`run`). Only a second tap that lands before the
// screen draws the first one reaches it, and the test renderer cannot tap twice inside one frame.
describe('a later update, the note on installs already shown', () => {
  it('starts by itself once the waiting changes are in the cloud', async () => {
    explainedBefore();
    mockSync.queued = { pending: 2, refused: 0 };
    const drawn = await showNotice();
    await fireEvent.press(screen.getByText('Оновити'));
    expect(download).not.toHaveBeenCalled();

    mockSync.queued = { pending: 0, refused: 0 };
    await drawn.rerender(<UpdateNotice />);

    expect(download).toHaveBeenCalledTimes(1);
  });

  it('starts nothing after "Пізніше" during the wait, even once the changes are sent', async () => {
    explainedBefore();
    mockSync.queued = { pending: 2, refused: 0 };
    const drawn = await showNotice();
    await fireEvent.press(screen.getByText('Оновити'));
    await fireEvent.press(await screen.findByText('Пізніше'));

    mockSync.queued = { pending: 0, refused: 0 };
    await drawn.rerender(<UpdateNotice />);

    expect(download).not.toHaveBeenCalled();
  });
});
