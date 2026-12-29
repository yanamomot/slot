import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import ClinicLayout from '@/app/clinic/_layout';
import CloseLayout from '@/app/clinic/close/_layout';
import CloseCalendar from '@/app/clinic/close/calendar';
import CloseTime from '@/app/clinic/close/index';
import Conflicts from '@/app/clinic/conflicts';
import Notify from '@/app/clinic/notify';
import type { StoredData } from '@/data/db/repository';
import { demoData } from '@/data/demo';
import { demoId } from '@/data/demoIds';
import { ScreenStack } from '@/features/navigation/ScreenStack';
import { appUnderTest, demoDatabase, type DemoDatabase } from '@/testing/app.testing';

jest.mock('@/data/cloud/client', () => ({
  countInCloud: () => Promise.reject(new Error('No cloud in a screen test')),
  readFromCloud: () => Promise.reject(new Error('No cloud in a screen test')),
  sendToCloud: () => Promise.reject(new Error('No cloud in a screen test')),
}));
jest.mock('@/features/calls/CallsProvider', () => ({ useCalls: () => ({ activeCall: null }) }));

// Today is Tuesday 15 December, 10:15. The endoscopy room still has Гончар Олег at 11:30 and Лисенко Ганна
// at 12:00; on Wednesday it has visits at 08:00, 10:00–10:45, 11:00–11:30 and 12:00, and the ultrasound room
// has one at 11:30.
const HONCHAR = 'Гончар Олег';
const honchar = demoId('apt-4');
const lysenko = demoId('apt-5');

/** Гончар already confirmed the visit on the phone. */
const honcharConfirmed: StoredData = {
  ...demoData,
  appointments: demoData.appointments.map((item) =>
    item.id === honchar ? { ...item, reminder: 'confirmed', reminderAt: '2026-12-14T16:00:00+02:00' } : item,
  ),
};

/** "Закрити день або час". */
const openClose = async (database: DemoDatabase) => {
  const app = appUnderTest(database);
  await renderRouter(
    {
      _layout: () => <ScreenStack />,
      // Where the save returns to: only where she lands matters here.
      settings: () => null,
      'clinic/_layout': ClinicLayout,
      'clinic/close/_layout': CloseLayout,
      'clinic/close/index': CloseTime,
      'clinic/close/calendar': CloseCalendar,
      'clinic/conflicts': Conflicts,
      'clinic/notify': Notify,
    },
    { initialUrl: '/clinic/close', wrapper: app.wrapper },
  );
  await screen.findByText('Закрити день або час');
  return app;
};

const visitIn = async (database: DemoDatabase, id: string) => {
  const found = (await database.read()).appointments.find((item) => item.id === id);
  if (!found) throw new Error('The visit is gone');
  return found;
};

const closuresIn = async (database: DemoDatabase) => (await database.read()).closures;

/** The endoscopy room closed today: Гончар cancelled, Лисенко moved, saved up to the list of whom to call. */
const openNotify = async (database: DemoDatabase) => {
  await openClose(database);
  await fireEvent.press(screen.getByText('Ендоскопія'));
  await fireEvent.press(screen.getByText('Закрити ці дні'));
  await fireEvent.press(await screen.findByText('Далі — вибрати новий час'));
  await fireEvent.press(await screen.findByLabelText(`Скасувати цей запис: ${HONCHAR}`));
  await fireEvent.press(screen.getByText('Перенести обидва й закрити'));
  await screen.findByText('Попередьте пацієнтів');
};

/** The closure and both visits are saved as the list of whom to call says. */
const expectClosed = async (database: DemoDatabase) => {
  expect(await closuresIn(database)).toHaveLength(1);
  expect((await visitIn(database, honchar)).status).toBe('cancelled');
  expect((await visitIn(database, lysenko)).startsAt).toBe('2026-12-16T09:00:00+02:00');
};

/** Everything is as before the closure. */
const expectTakenBack = async (database: DemoDatabase) => {
  expect(await closuresIn(database)).toEqual([]);
  expect(await visitIn(database, honchar)).toMatchObject({
    startsAt: '2026-12-15T11:30:00+02:00',
    status: 'active',
    reminder: 'confirmed',
    reminderAt: '2026-12-14T16:00:00+02:00',
  });
  expect(await visitIn(database, lysenko)).toMatchObject({
    startsAt: '2026-12-15T12:00:00+02:00',
    status: 'active',
  });
};

describe('the list of whom to call after a closure', () => {
  it('counts "Подзвонили" and takes the mark back on a second tap', async () => {
    await openNotify(await demoDatabase());
    const mark = () => screen.getByLabelText(`Подзвонили: ${HONCHAR}`);
    expect(screen.getByText('Подзвонили 0 з 2')).toBeOnTheScreen();

    await fireEvent.press(mark());
    expect(screen.getByText('Подзвонили 1 з 2')).toBeOnTheScreen();
    expect(mark()).toBeChecked();

    await fireEvent.press(mark());
    expect(screen.getByText('Подзвонили 0 з 2')).toBeOnTheScreen();
    expect(mark()).not.toBeChecked();
  });

  it('offers "Відмінити" only after "Готово", which takes back the closure and both visits', async () => {
    const database = await demoDatabase(honcharConfirmed);
    await openNotify(database);
    await fireEvent.press(screen.getByLabelText(`Подзвонили: ${HONCHAR}`));
    expect(screen.queryByText('Відмінити')).toBeNull();
    await expectClosed(database);

    await fireEvent.press(screen.getByText('Готово'));
    expect(screen.queryByText('Попередьте пацієнтів')).toBeNull();
    expect(screen.getByText('1 запис перенесено, 1 запис скасовано, кабінет «Ендоскопія» закрито')).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Відмінити'));

    expect(screen.queryByText('Відмінити')).toBeNull();
    await expectTakenBack(database);
  });

  it('asks on "Назад": staying keeps the list, closing offers "Відмінити" as "Готово" does', async () => {
    const database = await demoDatabase(honcharConfirmed);
    await openNotify(database);

    await fireEvent.press(screen.getByLabelText('Назад'));
    await fireEvent.press(await screen.findByText('Ні, залишити'));
    expect(screen.getByText('Попередьте пацієнтів')).toBeOnTheScreen();
    expect(screen.queryByText('Відмінити')).toBeNull();

    await fireEvent.press(screen.getByLabelText('Назад'));
    await fireEvent.press(await screen.findByText('Так, закрити'));
    expect(screen.queryByText('Попередьте пацієнтів')).toBeNull();
    await fireEvent.press(screen.getByText('Відмінити'));

    await expectTakenBack(database);
  });
});

/** One step of a time wheel, as TalkBack moves it. */
const step = async (wheel: 'Година' | 'Хвилини', actionName: 'increment' | 'decrement') =>
  fireEvent(screen.getByLabelText(wheel), 'accessibilityAction', { nativeEvent: { actionName } });

describe('closing a part of one day in one room', () => {
  it('lists and moves only the visit of that room inside those hours', async () => {
    const database = await demoDatabase();
    await openClose(database);
    await fireEvent.press(screen.getByText('Ендоскопія'));
    await fireEvent.press(screen.getByText('Частину дня'));
    await fireEvent.press(screen.getByLabelText(/^16\sгрудня, середа/));
    // From 12:00–13:00 to 11:00–12:00: the visit at 12:00 starts as the closed time ends.
    await fireEvent.press(screen.getByLabelText('З: 12:00'));
    await step('Година', 'decrement');
    await fireEvent.press(screen.getByText('Готово'));
    await fireEvent.press(screen.getByLabelText('До: 13:00'));
    await step('Година', 'decrement');
    await fireEvent.press(screen.getByText('Готово'));

    await fireEvent.press(screen.getByText('Закрити цей час'));
    await fireEvent.press(await screen.findByText('Далі — вибрати новий час'));
    await screen.findByText('Перенести записи');
    expect(screen.getByText('Гнатюк Тарас')).toBeOnTheScreen();
    expect(screen.getAllByLabelText(/^Скасувати цей запис: /)).toHaveLength(1);
    await fireEvent.press(screen.getByText('Перенести й закрити'));

    expect(await closuresIn(database)).toMatchObject([
      { roomId: demoId('room-endo'), kind: 'time', day: '2026-12-16', start: '11:00', end: '12:00' },
    ]);
    const changed = (await database.read()).appointments.filter(
      (item) => demoData.appointments.find(({ id }) => id === item.id)?.startsAt !== item.startsAt,
    );
    expect(changed.map(({ id }) => id)).toEqual([demoId('apt-wed-4')]);
  });
});

/** Opens the calendar from the "з" or "по" box and taps a day of December there. */
const pickDay = async (box: 'З' | 'По', day: number) => {
  await fireEvent.press(screen.getByLabelText(new RegExp(`^${box}: `)));
  await fireEvent.press(await screen.findByLabelText(new RegExp(`^${day}\\sгрудня`)));
  await screen.findByText('Закрити день або час');
};

/** The dates of the "з" and "по" boxes. */
const expectRange = (from: number, to: number) => {
  expect(screen.getByLabelText(new RegExp(`^З: .*\\s${from}\\sгруд`))).toBeOnTheScreen();
  expect(screen.getByLabelText(new RegExp(`^По: .*\\s${to}\\sгруд`))).toBeOnTheScreen();
};

describe('the days of a closure, chosen in the calendar', () => {
  it('moves the other end along only when a tap would turn the range round', async () => {
    const database = await demoDatabase();
    await openClose(database);
    await fireEvent.press(screen.getByText('УЗІ'));

    // "з" after "по": "по" follows.
    await pickDay('З', 22);
    expectRange(22, 22);
    // "по" later: "з" stays. "з" inside the range: "по" stays.
    await pickDay('По', 27);
    expectRange(22, 27);
    await pickDay('З', 24);
    expectRange(24, 27);
    // "по" before "з": "з" follows.
    await pickDay('По', 18);
    expectRange(18, 18);
    // A range may end on a day off (Sunday 20).
    await pickDay('По', 20);
    expectRange(18, 20);

    await fireEvent.press(screen.getByText('Закрити ці дні'));
    await fireEvent.press(await screen.findByText('Так, закрити'));

    expect(await closuresIn(database)).toMatchObject([{ kind: 'days', from: '2026-12-18', to: '2026-12-20' }]);
  });

  it('sets only the day of a part of a day, where a day off cannot be picked', async () => {
    await openClose(await demoDatabase());
    await fireEvent.press(screen.getByText('УЗІ'));
    await fireEvent.press(screen.getByText('Частину дня'));

    await fireEvent.press(screen.getByText('Вибрати день'));
    expect(await screen.findByLabelText(/^20\sгрудня/)).toBeDisabled();
    await fireEvent.press(screen.getByLabelText(/^23\sгрудня/));

    expect(await screen.findByLabelText(/^23\sгрудня/)).toBeSelected();
    await fireEvent.press(screen.getByText('Цілі дні'));
    expectRange(15, 15);
  });
});
