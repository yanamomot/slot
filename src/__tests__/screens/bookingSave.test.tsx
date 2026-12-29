import { describe, expect, it, jest } from '@jest/globals';
import { captureMessage } from '@sentry/react-native';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { AccessibilityInfo } from 'react-native';

import BookingLayout from '@/app/book/[day]/_layout';
import Done from '@/app/book/[day]/done';
import Services from '@/app/book/[day]/services';
import TimeStep from '@/app/book/[day]/time';
import { DEMO_NOW, demoData } from '@/data/demo';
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
// Someone with no visit today: before the save the time step warns of nothing.
const patient = demoData.patients.find(
  ({ id }) => !demoData.appointments.some((item) => item.patientId === id && dayKeyOf(item.startsAt) === today),
);
if (!patient) throw new Error('The demo day has no patient free today');

const REPEAT = /чи це не повтор/;
const TIME = /^\d\d:\d\d$/;

/** The booking flow from step 2 for `patient`, at the gastroscopy's nearest free time, before "Записати". */
const openTimeStep = async (
  database: DemoDatabase,
  answer: SaveFailedAnswer = 'dismiss',
  alsoBook: readonly string[] = [],
) => {
  const app = appUnderTest(database, answer);
  await renderRouter(
    {
      _layout: () => <ScreenStack />,
      'book/[day]/_layout': BookingLayout,
      'book/[day]/services': Services,
      'book/[day]/time': TimeStep,
      'book/[day]/done': Done,
    },
    { initialUrl: `/book/${today}/services?patientId=${patient.id}`, wrapper: app.wrapper },
  );
  await fireEvent.press(await screen.findByText('Гастроскопія'));
  for (const name of alsoBook) await fireEvent.press(screen.getByText(name));
  await fireEvent.press(screen.getByText(/^Далі — час/));
  await fireEvent.press(await screen.findByText('Найближче вільне'));
  return app;
};

/** The time "Найближче вільне" picked: today, as the step says it. */
const pickedTime = (): string => {
  const time = /(\d\d:\d\d)/.exec(String(screen.getByText(/^Сьогодні о/).props.children))?.[1];
  if (!time) throw new Error('The nearest free time is not today');
  return time;
};

const demoIds = new Set(demoData.appointments.map(({ id }) => id));
/** The visits the test booked: active, and not of the demo day. */
const bookedIn = async (database: DemoDatabase) =>
  (await database.read()).appointments.filter((item) => !demoIds.has(item.id) && item.status === 'active');

describe('saving a booking', () => {
  it('leaves the time step as she saw it: no warning about the visit just booked', async () => {
    await openTimeStep(await demoDatabase());
    expect(screen.queryByText(REPEAT)).toBeNull();

    await fireEvent.press(screen.getByText('Записати'));

    expect(await screen.findByText('Записано!')).toBeOnTheScreen();
    // The time step stays drawn under "Записано!" while it leaves.
    expect(screen.queryByText(REPEAT, { includeHiddenElements: true })).toBeNull();
  });

  it('stays on the time step when the phone could not save, and books once on the next tap', async () => {
    const database = await demoDatabase();
    const { saveFailed } = await openTimeStep(database, 'dismiss');
    database.failNext();

    await fireEvent.press(screen.getByText('Записати'));

    expect(saveFailed.count).toBe(1);
    expect(screen.queryByText('Записано!')).toBeNull();
    expect(await bookedIn(database)).toEqual([]);
    // Live again: nothing was written, so nothing to warn about, and "Записати" works.
    expect(screen.queryByText(REPEAT)).toBeNull();
    await fireEvent.press(screen.getByText('Записати'));
    expect(await screen.findByText('Записано!')).toBeOnTheScreen();
    expect(await bookedIn(database)).toHaveLength(1);
  });

  it('books once when she tries the failed save again', async () => {
    const database = await demoDatabase();
    const { saveFailed } = await openTimeStep(database, 'retry');
    database.failNext();

    await fireEvent.press(screen.getByText('Записати'));

    expect(saveFailed.count).toBe(1);
    expect(await screen.findByText('Записано!')).toBeOnTheScreen();
    expect(await bookedIn(database)).toHaveLength(1);
  });

  it('does not book a time that passed while the failed save waited for her answer', async () => {
    const database = await demoDatabase();
    const { clock, saveFailed } = await openTimeStep(database, 'retry');
    const picked = pickedTime();
    database.failNext();
    saveFailed.meanwhile = () => clock.set(`${today}T${picked}:00+02:00`);

    await fireEvent.press(screen.getByText('Записати'));

    expect(saveFailed.count).toBe(1);
    expect(screen.queryByText('Записано!')).toBeNull();
    expect(await bookedIn(database)).toEqual([]);
    expect(await screen.findByText('Цей час уже минув. Виберіть інший.')).toBeOnTheScreen();
  });

  it('goes back to an earlier service whose time passed while the failed save waited, and says so', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    const database = await demoDatabase();
    const { clock, saveFailed } = await openTimeStep(database, 'retry', ['Колоноскопія']);
    const first = pickedTime();
    await fireEvent.press(screen.getByText(/^Далі —/));
    await screen.findByText(/послуга 2 з 2/);
    database.failNext();
    saveFailed.meanwhile = () => clock.set(`${today}T${first}:00+02:00`);
    announce.mockClear();

    await fireEvent.press(screen.getByText(/^Записати/));

    expect(await screen.findByText(/послуга 1 з 2/)).toBeOnTheScreen();
    expect(screen.getByText('Цей час уже минув. Виберіть інший.')).toBeOnTheScreen();
    expect(announce).toHaveBeenCalledWith('Цей час уже минув. Виберіть інший.');
    expect(await bookedIn(database)).toEqual([]);
    // Only the kind of the change: nothing about the patient or the visit.
    expect(captureMessage).toHaveBeenCalledWith('A change was dropped as outdated: book', 'error');
  });

  it('does not book a time that passed while the step was open', async () => {
    const database = await demoDatabase();
    const { clock } = await openTimeStep(database);
    const picked = pickedTime();
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    announce.mockClear();

    await act(() => clock.set(`${today}T${picked}:00+02:00`));

    expect(await screen.findByText('Цей час уже минув. Виберіть інший.')).toBeOnTheScreen();
    expect(announce).toHaveBeenCalledWith('Цей час уже минув. Виберіть інший.');
    await fireEvent.press(screen.getByText('Записати'));
    expect(screen.queryByText('Записано!')).toBeNull();
    expect(await bookedIn(database)).toEqual([]);
  });

  it('replaces the booking she corrects instead of adding a second one', async () => {
    const database = await demoDatabase();
    await openTimeStep(database);
    await fireEvent.press(screen.getByText('Записати'));
    await fireEvent.press(await screen.findByText('Щось не так? Виправити'));
    const [first] = await bookedIn(database);
    if (!first) throw new Error('The first booking was not saved');

    await fireEvent.press(await screen.findByText(/^Далі — час/));
    const times = await screen.findAllByText(TIME);
    const other = times.find((item) => !first.startsAt.includes(`T${String(item.props.children)}`));
    if (!other) throw new Error('No other free time to correct to');
    await fireEvent.press(other);
    await fireEvent.press(screen.getByText('Записати'));

    expect(await screen.findByText('Записано!')).toBeOnTheScreen();
    // The time step under "Записано!" still shows what she saw: the booking she corrected is no repeat.
    expect(screen.queryByText(REPEAT, { includeHiddenElements: true })).toBeNull();
    const visits = await bookedIn(database);
    expect(visits).toHaveLength(1);
    expect(visits[0]?.startsAt).not.toBe(first.startsAt);
  });
});
