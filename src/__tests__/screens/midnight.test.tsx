import { describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import BookingLayout from '@/app/book/[day]/_layout';
import Done from '@/app/book/[day]/done';
import ManualTime from '@/app/book/[day]/manual';
import Services from '@/app/book/[day]/services';
import TimeStep from '@/app/book/[day]/time';
import VisitLayout from '@/app/visit/[id]/_layout';
import VisitCard from '@/app/visit/[id]/index';
import MoveManualTime from '@/app/visit/[id]/manual';
import MoveTime from '@/app/visit/[id]/time';
import { DEMO_NOW, demoData } from '@/data/demo';
import type { Appointment } from '@/data/types';
import { canChange } from '@/data/visit';
import { ScreenStack } from '@/features/navigation/ScreenStack';
import { dayKeyOf } from '@/format/date';
import { appUnderTest, demoDatabase, type DemoDatabase } from '@/testing/app.testing';

jest.mock('@/data/cloud/client', () => ({
  countInCloud: () => Promise.reject(new Error('No cloud in a screen test')),
  readFromCloud: () => Promise.reject(new Error('No cloud in a screen test')),
  sendToCloud: () => Promise.reject(new Error('No cloud in a screen test')),
}));
jest.mock('@/features/calls/CallsProvider', () => ({ useCalls: () => ({ activeCall: null }) }));

const today = dayKeyOf(DEMO_NOW);
const tomorrow = '2026-12-16';
/** Five minutes after the demo day ends. */
const AFTER_MIDNIGHT = `${tomorrow}T00:05:00+02:00`;
const PASSED = 'Цей час уже минув. Виберіть інший.';
const TIME = /^\d\d:\d\d$/;

const patient = demoData.patients.find(
  ({ id }) => !demoData.appointments.some((item) => item.patientId === id && dayKeyOf(item.startsAt) === today),
);
if (!patient) throw new Error('The demo day has no patient free today');

const find = (what: string, test: (item: Appointment) => boolean): Appointment => {
  const found = demoData.appointments.find((item) => canChange(item, DEMO_NOW) && test(item));
  if (!found) throw new Error(`The demo day has no ${what}`);
  return found;
};
const todays = find('visit of today that can move', (item) => dayKeyOf(item.startsAt) === today);
// Of the same week, so today is on its week strip; still movable after midnight.
const later = find('visit of tomorrow that can move', (item) => dayKeyOf(item.startsAt) === tomorrow);

const demoIds = new Set(demoData.appointments.map(({ id }) => id));
const bookedIn = async (database: DemoDatabase) =>
  (await database.read()).appointments.filter((item) => !demoIds.has(item.id) && item.status === 'active');

const startOfVisit = async (database: DemoDatabase, visit: Appointment) =>
  (await database.read()).appointments.find(({ id }) => id === visit.id)?.startsAt;

/** Step 3 of a gastroscopy booking opened for today. */
const openBookingTime = async () => {
  const database = await demoDatabase();
  const app = appUnderTest(database);
  await renderRouter(
    {
      _layout: () => <ScreenStack />,
      'book/[day]/_layout': BookingLayout,
      'book/[day]/services': Services,
      'book/[day]/time': TimeStep,
      'book/[day]/manual': ManualTime,
      'book/[day]/done': Done,
    },
    { initialUrl: `/book/${today}/services?patientId=${patient.id}`, wrapper: app.wrapper },
  );
  await fireEvent.press(await screen.findByText('Гастроскопія'));
  await fireEvent.press(screen.getByText(/^Далі — час/));
  await screen.findByText('Найближче вільне');
  return { ...app, database };
};

const openMove = async (visit: Appointment) => {
  const database = await demoDatabase();
  const app = appUnderTest(database);
  await renderRouter(
    {
      _layout: () => <ScreenStack />,
      index: () => null,
      'visit/[id]/_layout': VisitLayout,
      'visit/[id]/index': VisitCard,
      'visit/[id]/time': MoveTime,
      'visit/[id]/manual': MoveManualTime,
    },
    { initialUrl: `/visit/${visit.id}/time`, wrapper: app.wrapper },
  );
  await screen.findByText('Перенести · дата й час');
  return { ...app, database };
};

/** Picks today's first free time on the move step of tomorrow's visit, and gives it. */
const pickToday = async () => {
  await fireEvent.press(screen.getByLabelText(/^15 грудня/));
  const [first] = await screen.findAllByText(TIME);
  if (!first) throw new Error('No free time today');
  await fireEvent.press(first);
  return String(first.props.children);
};

describe('midnight on the time step of a booking', () => {
  it('drops the day gone by and offers the new day, which can be booked', async () => {
    const { clock, database } = await openBookingTime();
    expect(screen.getByText('Записати')).toBeOnTheScreen();

    await act(() => clock.set(AFTER_MIDNIGHT));

    expect(screen.queryAllByText(TIME)).toEqual([]);
    expect(screen.queryByText('Записати')).toBeNull();
    await fireEvent.press(screen.getByText(/^Сьогодні о/));
    await fireEvent.press(screen.getByText('Записати'));
    expect(await screen.findByText('Записано!')).toBeOnTheScreen();
    const [visit] = await bookedIn(database);
    expect(visit && dayKeyOf(visit.startsAt)).toBe(tomorrow);
  });

  it('says the time she picked has passed', async () => {
    const { clock } = await openBookingTime();
    await fireEvent.press(screen.getByText(/^Сьогодні о/));

    await act(() => clock.set(AFTER_MIDNIGHT));

    expect(screen.getByText(PASSED)).toBeOnTheScreen();
    expect(screen.queryByText('Записати')).toBeNull();
  });

  it('refuses the time set by hand on the day gone by', async () => {
    const { clock, database } = await openBookingTime();
    await fireEvent.press(screen.getByText('Інший час вручну…'));
    const save = await screen.findByRole('button', { name: /^Записати на/ });
    expect(save).toBeEnabled();

    await act(() => clock.set(AFTER_MIDNIGHT));

    expect(screen.getByText(PASSED)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /^Записати на/ })).toBeDisabled();
    await fireEvent.press(screen.getByRole('button', { name: /^Записати на/ }));
    expect(await bookedIn(database)).toEqual([]);
  });
});

describe('midnight during a move', () => {
  it('goes from the time step to the card, as the visit became a day gone by', async () => {
    const { clock } = await openMove(todays);

    await act(() => clock.set(AFTER_MIDNIGHT));

    expect(await screen.findByText('Запис минулого дня не можна перенести чи скасувати.')).toBeOnTheScreen();
    expect(screen.queryByText('Перенести')).toBeNull();
  });

  it('goes from the manual time to the card, as the visit became a day gone by', async () => {
    const { clock } = await openMove(todays);
    await fireEvent.press(screen.getByText('Інший час вручну…'));
    await screen.findByText('Час вручну');

    await act(() => clock.set(AFTER_MIDNIGHT));

    expect(await screen.findByText('Запис минулого дня не можна перенести чи скасувати.')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Перенести на/ })).toBeNull();
  });

  it('says the picked time of the day gone by has passed, and offers no "Перенести"', async () => {
    const { clock, database } = await openMove(later);
    await pickToday();
    expect(screen.getByText('Перенести')).toBeOnTheScreen();

    await act(() => clock.set(AFTER_MIDNIGHT));

    expect(screen.getByText(PASSED)).toBeOnTheScreen();
    expect(screen.queryByText('Перенести')).toBeNull();
    expect(await startOfVisit(database, later)).toBe(later.startsAt);
  });

  it('refuses the time set by hand on the day gone by', async () => {
    const { clock, database } = await openMove(later);
    const time = await pickToday();
    await fireEvent.press(screen.getByText('Інший час вручну…'));
    const save = await screen.findByRole('button', { name: `Перенести на ${time}` });
    expect(save).toBeEnabled();

    await act(() => clock.set(AFTER_MIDNIGHT));

    expect(screen.getByText(PASSED)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: `Перенести на ${time}` })).toBeDisabled();
    await fireEvent.press(screen.getByRole('button', { name: `Перенести на ${time}` }));
    expect(await startOfVisit(database, later)).toBe(later.startsAt);
  });
});
