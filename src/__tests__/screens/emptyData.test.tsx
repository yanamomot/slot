import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import Search from '@/app/(tabs)/search';
import Day from '@/app/(tabs)/index';
import Settings from '@/app/(tabs)/settings';
import Services from '@/app/clinic/services';
import { EMPTY_DATA } from '@/data/db/repository';
import { DEMO_NOW } from '@/data/demo';
import { ScreenStack } from '@/features/navigation/ScreenStack';
import { dayKeyOf } from '@/format/date';
import { appUnderTest, demoDatabase } from '@/testing/app.testing';

jest.mock('@/data/cloud/client', () => ({
  countInCloud: () => Promise.reject(new Error('No cloud in a screen test')),
  readFromCloud: () => Promise.reject(new Error('No cloud in a screen test')),
  sendToCloud: () => Promise.reject(new Error('No cloud in a screen test')),
}));
jest.mock('@/features/calls/CallsProvider', () => ({ useCalls: () => ({ activeCall: null, callerIdOn: true }) }));
jest.mock('@/features/auth/AuthProvider', () => ({
  useAuth: () => ({ signIn: jest.fn() }),
  useSignedInEmail: () => 'test@example.com',
}));
jest.mock('@/features/sync/SyncProvider', () => ({
  useSync: () => ({
    status: { running: false, problem: null, detail: null, problemSince: null, lastSyncedAt: null },
    queued: { pending: 0, refused: 0 },
    state: { kind: 'saved' },
  }),
}));
// Ships only ES modules, which Jest cannot load; with no one to find, the list is never drawn.
jest.mock('@shopify/flash-list', () => ({ FlashList: () => null }));
// The offer of a new version asks the cloud, not the records; it has tests of its own.
jest.mock('@/features/updates/UpdateNotice', () => ({ UpdateNotice: () => null }));

const stub = () => null;

/** A screen of a phone with no records at all, with stubs for where it leads. */
const openEmpty = async (initialUrl: string) => {
  const database = await demoDatabase(EMPTY_DATA);
  await renderRouter(
    {
      _layout: () => <ScreenStack />,
      index: Day,
      search: Search,
      settings: Settings,
      'clinic/services': Services,
      'clinic/room/[id]': stub,
      'book/[day]/patient': stub,
    },
    { initialUrl, wrapper: appUnderTest(database).wrapper },
  );
};

describe('the day with no records', () => {
  it('says where to start and leads to a new room, with "Записати" grey', async () => {
    await openEmpty('/');

    expect(await screen.findByText('Спершу додайте кабінет і послуги')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Записати' })).toBeDisabled();
    expect(screen.queryByText('Усі')).toBeNull();
    await fireEvent.press(screen.getByText('Новий кабінет'));
    expect(screen).toHavePathname('/clinic/room/new');
  });
});

describe('search with no records', () => {
  it('says no one was found and books the typed name as a new patient', async () => {
    await openEmpty('/search');
    expect(await screen.findByText(/^Знайдіть пацієнта/)).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('Прізвище, ім’я або телефон'), 'Тестенко');

    expect(await screen.findByText('Нікого не знайдено')).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Записати нового пацієнта'));
    expect(screen).toHavePathname(`/book/${dayKeyOf(DEMO_NOW)}/patient`);
    expect(screen).toHaveSearchParams({ day: dayKeyOf(DEMO_NOW), name: 'Тестенко' });
  });
});

describe('settings with no records', () => {
  it('opens a list of rooms that has only "Новий кабінет"', async () => {
    await openEmpty('/settings');

    await fireEvent.press(await screen.findByText('Послуги й кабінети'));

    expect(await screen.findByText('Новий кабінет')).toBeOnTheScreen();
    expect(screen.queryByText('+ послуга')).toBeNull();
    await fireEvent.press(screen.getByText('Новий кабінет'));
    expect(screen).toHavePathname('/clinic/room/new');
  });
});
