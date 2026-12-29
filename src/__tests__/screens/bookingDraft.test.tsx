import { describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import BookingLayout from '@/app/book/[day]/_layout';
import Done from '@/app/book/[day]/done';
import Services from '@/app/book/[day]/services';
import TimeStep from '@/app/book/[day]/time';
import { DEMO_NOW, demoData } from '@/data/demo';
import { ScreenStack } from '@/features/navigation/ScreenStack';
import { dayKeyOf } from '@/format/date';
import { appUnderTest, bookedIn, demoDatabase, type DemoDatabase } from '@/testing/app.testing';

jest.mock('@/data/cloud/client');
jest.mock('@/features/calls/CallsProvider');

const today = dayKeyOf(DEMO_NOW);
const patient = demoData.patients.find(
  ({ id }) => !demoData.appointments.some((item) => item.patientId === id && dayKeyOf(item.startsAt) === today),
);
if (!patient) throw new Error('The demo day has no patient free today');

/** Step 2 of a booking for `patient`, today. */
const openServices = async (database: DemoDatabase) => {
  const app = appUnderTest(database);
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
  await screen.findByText('Гастроскопія');
  return app;
};

/** Taps "Найближче вільне" of the open time step and gives the time it says, of today. */
const takeNearest = async (): Promise<string> => {
  const nearest = await screen.findByText(/^Сьогодні о/);
  const time = /(\d\d:\d\d)/.exec(String(nearest.props.children))?.[1];
  if (!time) throw new Error('The nearest free time is not today');
  await fireEvent.press(nearest);
  return time;
};

/** Steps 2 and 3 for a gastroscopy and a kidney ultrasound: the gastroscopy at its nearest free time of
 * today, the ultrasound at the time suggested after it. Gives both times. */
const pickBoth = async () => {
  await fireEvent.press(screen.getByText('Гастроскопія'));
  await fireEvent.press(screen.getByText('УЗІ нирок'));
  await fireEvent.press(screen.getByText(/^Далі — час/));
  const first = await takeNearest();
  await fireEvent.press(screen.getByText('Далі — УЗІ нирок'));
  return { first, second: await suggestedAfterFirst() };
};

/** The time step 3 suggests, and picks, for the second service: right after the first. */
const suggestedAfterFirst = async (): Promise<string> => {
  await screen.findByText('Найближче після першої послуги');
  const [, value] = screen.getAllByText(/^(Найближче після першої послуги|\d\d:\d\d)$/);
  if (!value) throw new Error('No time suggested after the first service');
  return String(value.props.children);
};

describe('a booking of two services', () => {
  it('saves both visits at the times picked', async () => {
    const database = await demoDatabase();
    await openServices(database);
    const { first, second } = await pickBoth();

    await fireEvent.press(screen.getByText('Записати обидві'));

    expect(await screen.findByText('Записано!')).toBeOnTheScreen();
    const starts = (await bookedIn(database)).map(({ startsAt }) => startsAt).sort();
    expect(starts).toEqual([`${today}T${first}:00+02:00`, `${today}T${second}:00+02:00`]);
  });

  it('goes back to the first time when it passed before "Записати обидві", and saves nothing', async () => {
    const database = await demoDatabase();
    const { clock } = await openServices(database);
    const { first } = await pickBoth();
    await act(() => clock.set(`${today}T${first}:00+02:00`));

    await fireEvent.press(screen.getByText('Записати обидві'));

    expect(await screen.findByText('Коли гастроскопія?')).toBeOnTheScreen();
    expect(screen.getByText('Цей час уже минув. Виберіть інший.')).toBeOnTheScreen();
    expect(await bookedIn(database)).toEqual([]);
  });

  it('drops the time she picked for the second service when the first one changes', async () => {
    const database = await demoDatabase();
    await openServices(database);
    const { second } = await pickBoth();
    // Her own pick for the ultrasound: the last free time of the day, not the one suggested.
    const own = (await screen.findAllByText(/^\d\d:\d\d$/)).at(-1);
    if (!own || String(own.props.children) === second) throw new Error('No other time for the ultrasound');
    await fireEvent.press(own);

    await fireEvent.press(screen.getByLabelText('Назад'));
    const later = (await screen.findAllByText(/^\d\d:\d\d$/)).find((item) => String(item.props.children) > second);
    if (!later) throw new Error('No later time for the gastroscopy');
    await fireEvent.press(later);
    await fireEvent.press(screen.getByText('Далі — УЗІ нирок'));
    const again = await suggestedAfterFirst();
    await fireEvent.press(screen.getByText('Записати обидві'));

    expect(await screen.findByText('Записано!')).toBeOnTheScreen();
    const starts = (await bookedIn(database)).map(({ startsAt }) => startsAt).sort();
    expect(starts).toEqual([`${today}T${String(later.props.children)}:00+02:00`, `${today}T${again}:00+02:00`]);
    expect(again).not.toBe(String(own.props.children));
  });
});

describe('the add-ons of a service', () => {
  it('show right under the row of their service, before the next row of the room', async () => {
    await openServices(await demoDatabase());
    await fireEvent.press(screen.getByText('Гастроскопія'));
    await screen.findByLabelText(/^Гастроскопія: Біопсія/);

    // Гастроскопія and Колоноскопія make the first row of the room, Гастро + колоно the second.
    const order = screen
      .getAllByText(/^(Гастроскопія: доповнення|Гастро \+ колоно)$/)
      .map(({ props }) => props.children);
    expect(order).toEqual(['Гастроскопія: доповнення', 'Гастро + колоно']);
  });

  it('go with the service when it is unticked', async () => {
    await openServices(await demoDatabase());
    await fireEvent.press(screen.getByText('Гастроскопія'));
    await fireEvent.press(await screen.findByLabelText(/^Гастроскопія: Біопсія/));
    expect(screen.getByLabelText(/^Гастроскопія: Біопсія/)).toBeChecked();

    await fireEvent.press(screen.getByText('Гастроскопія'));
    await fireEvent.press(screen.getByText('Гастроскопія'));

    expect(await screen.findByLabelText(/^Гастроскопія: Біопсія/)).not.toBeChecked();
  });
});
