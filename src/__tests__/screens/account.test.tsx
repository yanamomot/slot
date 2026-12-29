import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import Account from '@/app/account';
import { saveChanges } from '@/data/db/repository';
import { demoData } from '@/data/demo';
import { ScreenStack } from '@/features/navigation/ScreenStack';
import { appUnderTest, demoDatabase, type DemoDatabase } from '@/testing/app.testing';

const mockSignOut = jest.fn(async () => true);
const mockSyncNow = jest.fn();

jest.mock('@/data/cloud/client', () => ({
  countInCloud: () => Promise.reject(new Error('No cloud in a screen test')),
  readFromCloud: () => Promise.reject(new Error('No cloud in a screen test')),
  sendToCloud: () => Promise.reject(new Error('No cloud in a screen test')),
}));
jest.mock('@/features/auth/AuthProvider', () => ({
  useAuth: () => ({ signIn: jest.fn(), signOut: mockSignOut }),
  useSignedInEmail: () => 'test@example.com',
}));
// The sync as it is with internet: nothing in the way, so only the queue on the phone decides.
jest.mock('@/features/sync/SyncProvider', () => ({
  useSync: () => ({
    status: { running: false, problem: null, detail: null, problemSince: null, lastSyncedAt: null },
    queued: { pending: 0, refused: 0 },
    state: { kind: 'saved' },
    syncNow: mockSyncNow,
    report: jest.fn(),
  }),
}));

beforeEach(() => {
  jest.clearAllMocks();
});

/** The demo records with nothing waiting for the cloud. */
const allSent = async () => {
  const database = await demoDatabase();
  await database.db.runAsync('DELETE FROM outbox', []);
  return database;
};

/** One change of a visit written on the phone and not yet sent. */
const changeWaits = async ({ db }: DemoDatabase) => {
  const [first] = demoData.appointments;
  if (!first) throw new Error('The demo day has no visit');
  await saveChanges(db, demoData, {
    ...demoData,
    appointments: demoData.appointments.map((item) => (item.id === first.id ? { ...item, attended: true } : item)),
  });
};

const openAccount = async (database: DemoDatabase) => {
  await renderRouter(
    { _layout: () => <ScreenStack />, account: Account },
    { initialUrl: '/account', wrapper: appUnderTest(database).wrapper },
  );
  await screen.findByText('Вийти з акаунта');
};

describe('signing out', () => {
  it('asks first, and signs out once she says yes', async () => {
    await openAccount(await allSent());

    await fireEvent.press(screen.getByText('Вийти з акаунта'));
    expect(await screen.findByText('Вийти з акаунта?')).toBeOnTheScreen();
    expect(mockSignOut).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByText('Так, вийти з акаунта'));

    expect(mockSignOut).toHaveBeenCalledTimes(1);
  });

  it('stays signed in after "Ні, залишитися"', async () => {
    await openAccount(await allSent());

    await fireEvent.press(screen.getByText('Вийти з акаунта'));
    await fireEvent.press(await screen.findByText('Ні, залишитися'));

    expect(mockSignOut).not.toHaveBeenCalled();
  });

  it('is not possible while changes wait for the cloud: it sends them and explains', async () => {
    const database = await allSent();
    await changeWaits(database);
    await openAccount(database);

    await fireEvent.press(screen.getByText('Вийти з акаунта'));

    expect(await screen.findByText('Поки що вийти не можна')).toBeOnTheScreen();
    expect(mockSyncNow).toHaveBeenCalledTimes(1);
    expect(mockSignOut).not.toHaveBeenCalled();
  });

  it('is possible with only changes the cloud refused, and says they stay on the phone', async () => {
    const database = await allSent();
    await changeWaits(database);
    await database.db.runAsync("UPDATE outbox SET rejected = '23514 check violation'", []);
    await openAccount(database);

    await fireEvent.press(screen.getByText('Вийти з акаунта'));

    expect(await screen.findByText(/^Хмара не прийняла частину змін/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Так, вийти з акаунта'));
    expect(mockSignOut).toHaveBeenCalledTimes(1);
  });

  it('is stopped when a change was made while the question was open', async () => {
    const database = await allSent();
    await openAccount(database);
    await fireEvent.press(screen.getByText('Вийти з акаунта'));
    await screen.findByText('Вийти з акаунта?');

    await changeWaits(database);
    await fireEvent.press(screen.getByText('Так, вийти з акаунта'));

    expect(await screen.findByText('Поки що вийти не можна')).toBeOnTheScreen();
    expect(mockSignOut).not.toHaveBeenCalled();
  });

  // A sign-out the session refused (`false`) goes to the crash screen from AuthProvider; one that throws here
  // (the mark that the records are to leave cannot be kept) is this screen's to say.
  it('keeps her signed in and says so when the sign-out throws', async () => {
    mockSignOut.mockRejectedValueOnce(new Error('keystore'));
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    await openAccount(await allSent());

    await fireEvent.press(screen.getByText('Вийти з акаунта'));
    await fireEvent.press(await screen.findByText('Так, вийти з акаунта'));

    expect(await screen.findByText('Не вдалося вийти з акаунта')).toBeOnTheScreen();
  });
});
