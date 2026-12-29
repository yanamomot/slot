import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import VisitLayout from '@/app/visit/[id]/_layout';
import VisitCard from '@/app/visit/[id]/index';
import { DEMO_NOW, demoData } from '@/data/demo';
import type { Appointment } from '@/data/types';
import { canChange } from '@/data/visit';
import { ScreenStack } from '@/features/navigation/ScreenStack';
import { dayKeyOf } from '@/format/date';
import { appUnderTest, demoDatabase, type DemoDatabase, type SaveFailedAnswer } from '@/testing/app.testing';

jest.mock('@/data/cloud/client', () => ({
  countInCloud: () => Promise.reject(new Error('No cloud in a screen test')),
  readFromCloud: () => Promise.reject(new Error('No cloud in a screen test')),
  sendToCloud: () => Promise.reject(new Error('No cloud in a screen test')),
}));
jest.mock('@/features/calls/CallsProvider', () => ({ useCalls: () => ({ activeCall: null }) }));

const today = dayKeyOf(DEMO_NOW);
const started = (item: Appointment) => new Date(item.startsAt).getTime() <= new Date(DEMO_NOW).getTime();
const find = (what: string, test: (item: Appointment) => boolean): Appointment => {
  const found = demoData.appointments.find(test);
  if (!found) throw new Error(`The demo day has no ${what}`);
  return found;
};
const coming = find('visit to come', (item) => canChange(item, DEMO_NOW) && !started(item));
const unmarked = find(
  'visit of today begun and not marked',
  (item) => item.status === 'active' && dayKeyOf(item.startsAt) === today && started(item) && item.attended === null,
);
const pastDay = find('visit of a day gone by', (item) => item.status === 'active' && dayKeyOf(item.startsAt) < today);
const cancelledOne = find('cancelled visit', (item) => item.status === 'cancelled');

const openCard = async (database: DemoDatabase, visit: Appointment, answer: SaveFailedAnswer = 'dismiss') => {
  const app = appUnderTest(database, answer);
  await renderRouter(
    {
      _layout: () => <ScreenStack />,
      // The day she goes back to: only where she lands matters here.
      index: () => null,
      'visit/[id]/_layout': VisitLayout,
      'visit/[id]/index': VisitCard,
    },
    { initialUrl: `/visit/${visit.id}`, wrapper: app.wrapper },
  );
  await screen.findByText('Запис');
  return app;
};

const stored = async (database: DemoDatabase, visit: Appointment) => {
  const found = (await database.read()).appointments.find(({ id }) => id === visit.id);
  if (!found) throw new Error('The visit is gone');
  return found;
};

describe('cancelling from the visit card', () => {
  it('keeps the visit after "Ні, залишити"', async () => {
    const database = await demoDatabase();
    await openCard(database, coming);

    await fireEvent.press(screen.getByText('Скасувати запис'));
    await fireEvent.press(await screen.findByText('Ні, залишити'));

    expect((await stored(database, coming)).status).toBe('active');
    expect(screen.getByText('Скасувати запис')).toBeOnTheScreen();
  });

  it('cancels after "Так, скасувати", and "Відмінити" brings the visit back', async () => {
    const database = await demoDatabase();
    await openCard(database, coming);

    await fireEvent.press(screen.getByText('Скасувати запис'));
    await fireEvent.press(await screen.findByText('Так, скасувати'));

    expect(await screen.findByText(/^Запис .+ скасовано$/)).toBeOnTheScreen();
    expect((await stored(database, coming)).status).toBe('cancelled');
    await fireEvent.press(screen.getByText('Відмінити'));
    expect((await stored(database, coming)).status).toBe('active');
  });

  it('changes nothing and offers no "Відмінити" when the phone could not save', async () => {
    const database = await demoDatabase();
    const { saveFailed } = await openCard(database, coming);
    database.failNext();

    await fireEvent.press(screen.getByText('Скасувати запис'));
    await fireEvent.press(await screen.findByText('Так, скасувати'));

    expect(saveFailed.count).toBe(1);
    expect(screen.queryByText('Відмінити')).toBeNull();
    expect((await stored(database, coming)).status).toBe('active');
    expect(screen.getByText('Скасувати запис')).toBeOnTheScreen();
  });

  it('does not cancel a visit whose day went by while the failed save waited for her answer', async () => {
    const database = await demoDatabase();
    const { clock, saveFailed } = await openCard(database, coming, 'retry');
    database.failNext();
    // Long after the visit's day.
    saveFailed.meanwhile = () => clock.set('2027-06-01T08:00:00+03:00');

    await fireEvent.press(screen.getByText('Скасувати запис'));
    await fireEvent.press(await screen.findByText('Так, скасувати'));

    expect(saveFailed.count).toBe(1);
    expect(screen.queryByText('Відмінити')).toBeNull();
    expect((await stored(database, coming)).status).toBe('active');
    expect(await screen.findByText('Запис минулого дня не можна перенести чи скасувати.')).toBeOnTheScreen();
  });
});

describe('marking whether the patient came', () => {
  it('marks "Прийшов", after which the visit can no longer move or be cancelled', async () => {
    const database = await demoDatabase();
    await openCard(database, unmarked);

    await fireEvent.press(screen.getByText('Прийшов'));

    expect((await stored(database, unmarked)).attended).toBe(true);
    expect(await screen.findByText(/^Пацієнт уже прийшов/)).toBeOnTheScreen();
    expect(screen.queryByText('Перенести')).toBeNull();
    expect(screen.queryByText('Скасувати запис')).toBeNull();
  });

  it('marks "Не прийшов" and offers to book again', async () => {
    const database = await demoDatabase();
    await openCard(database, unmarked);

    await fireEvent.press(screen.getByText('Не прийшов'));

    expect((await stored(database, unmarked)).attended).toBe(false);
    expect(await screen.findByText('Записати знову')).toBeOnTheScreen();
  });

  it('asks nothing about a visit that has not begun', async () => {
    await openCard(await demoDatabase(), coming);
    expect(screen.queryByText(/пацієнт прийшов\?$/i)).toBeNull();
  });
});

describe('what a visit offers', () => {
  it('only shows a visit of a day gone by, with the reason', async () => {
    await openCard(await demoDatabase(), pastDay);
    expect(screen.queryByText('Перенести')).toBeNull();
    expect(screen.queryByText('Скасувати запис')).toBeNull();
    expect(screen.getByText('Запис минулого дня не можна перенести чи скасувати.')).toBeOnTheScreen();
  });

  it('marks a cancelled visit and offers only to book again', async () => {
    await openCard(await demoDatabase(), cancelledOne);
    expect(screen.getByText('Запис скасовано')).toBeOnTheScreen();
    expect(screen.getByText('Записати знову')).toBeOnTheScreen();
    expect(screen.queryByText('Перенести')).toBeNull();
    expect(screen.queryByText('Скасувати запис')).toBeNull();
  });
});
