import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import Restore from '@/app/restore';
import type { CloudCounter, CloudReader } from '@/data/cloud/pull';
import type { CloudFailure } from '@/data/cloud/push';
import { EMPTY_DATA } from '@/data/db/repository';
import { ScreenStack } from '@/features/navigation/ScreenStack';
import { SyncProvider } from '@/features/sync/SyncProvider';
import { appUnderTest, demoDatabase } from '@/testing/app.testing';

const mockCount = jest.fn<CloudCounter>();
const mockRead = jest.fn<CloudReader>();
const mockAuth = {
  state: { kind: 'signedIn', welcome: false, relogin: false },
  signOut: jest.fn(async () => true),
};

jest.mock('@/data/cloud/client', () => ({
  countInCloud: (...args: Parameters<CloudCounter>) => mockCount(...args),
  readFromCloud: (...args: Parameters<CloudReader>) => mockRead(...args),
  sendToCloud: () => Promise.reject(new Error('A restore sends nothing')),
}));
jest.mock('@/features/auth/AuthProvider', () => ({ useAuth: () => mockAuth }));
// The sync starts only once the records are in; the network's news are not part of a restore.
jest.mock('@react-native-community/netinfo', () => ({
  __esModule: true,
  default: { addEventListener: () => () => undefined },
}));
jest.mock('@/features/sync/sendReport', () => ({ sendSyncReport: jest.fn() }));
jest.mock('@/features/updates/UpdateNotice', () => ({ UpdateNotice: () => null }));

const FAILED = 'Не вдалося відновити записи';
const RUNNING = 'Відновлюємо записи з хмари…';
const ROOM = {
  id: '00000000-0000-4000-8000-000000000001',
  name: 'Тестовий кабінет',
  color: 'blue',
  hidden: false,
  created_at: '2026-12-01T08:00:00+00:00',
  updated_at: '2026-12-01T08:00:00+00:00',
  version: 1,
  deleted: false,
};

/** The cloud answers every count with this failure. */
const failWith = (kind: CloudFailure['kind']) =>
  mockCount.mockResolvedValue({ ok: false, failure: { kind, message: '42501: refused' } });

/** A cloud that holds one room. */
const holdOneRoom = () => {
  mockCount.mockImplementation(async (table) => ({ ok: true, count: table === 'rooms' ? 1 : 0 }));
  mockRead.mockImplementation(async (table, _columns, afterVersion) => ({
    ok: true,
    rows: table === 'rooms' && afterVersion < ROOM.version ? [ROOM] : [],
  }));
};

beforeEach(() => {
  // Only these two: a reset of all mocks would also empty React Native's own (AppState).
  mockCount.mockReset();
  mockRead.mockReset();
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  jest.spyOn(console, 'error').mockImplementation(() => undefined);
});

/** The restore screen of an empty phone, with the sync of the app behind it. */
const openRestore = async () => {
  const database = await demoDatabase(EMPTY_DATA);
  const app = appUnderTest(database, 'dismiss', { restored: false });
  const Root = () => (
    <SyncProvider>
      <ScreenStack />
    </SyncProvider>
  );
  await renderRouter({ _layout: Root, restore: Restore }, { initialUrl: '/restore', wrapper: app.wrapper });
  return database;
};

describe('restoring the records of an empty phone', () => {
  it('says it is restoring while the cloud has not answered', async () => {
    mockCount.mockReturnValue(new Promise(() => undefined));

    await openRestore();

    expect(await screen.findByText(RUNNING)).toBeOnTheScreen();
    expect(screen.queryByText('Спробувати ще раз')).toBeNull();
  });

  it('asks to check the internet when offline, with no sign-out to strand her', async () => {
    failWith('offline');

    await openRestore();

    expect(await screen.findByText(FAILED)).toBeOnTheScreen();
    expect(screen.getByText(/Перевірте, чи є інтернет/)).toBeOnTheScreen();
    expect(screen.getByText('Спробувати ще раз')).toBeOnTheScreen();
    expect(screen.queryByText('Вийти з акаунта')).toBeNull();
  });

  it('asks to wait when the cloud does not answer', async () => {
    failWith('cloudDown');

    await openRestore();

    expect(await screen.findByText(/Хмара зараз не відповідає/)).toBeOnTheScreen();
    expect(screen.getByText('Спробувати ще раз')).toBeOnTheScreen();
    expect(screen.getByText('Вийти з акаунта')).toBeOnTheScreen();
  });

  it.each([
    ['the session is gone', () => failWith('signedOut')],
    ['the cloud refuses the read', () => failWith('rejected')],
    ['the restore throws', () => mockCount.mockRejectedValue(new Error('unexpected answer'))],
  ])('offers to try again or write to Yana when %s', async (_case, fail) => {
    fail();

    await openRestore();

    expect(await screen.findByText(/Відновити їх зараз не виходить/)).toBeOnTheScreen();
    expect(screen.getByText('Спробувати ще раз')).toBeOnTheScreen();
    expect(screen.getByText('Вийти з акаунта')).toBeOnTheScreen();
  });

  it('brings the records on "Спробувати ще раз" once the cloud answers', async () => {
    failWith('offline');
    const database = await openRestore();
    await screen.findByText(FAILED);
    holdOneRoom();

    await fireEvent.press(screen.getByText('Спробувати ще раз'));

    // The records are in: the screen has nothing more to say, and the root layout opens the app.
    expect(screen.queryByText(FAILED)).toBeNull();
    expect(screen.queryByText(RUNNING)).toBeNull();
    expect((await database.read()).rooms.map(({ name }) => name)).toEqual([ROOM.name]);
  });
});
