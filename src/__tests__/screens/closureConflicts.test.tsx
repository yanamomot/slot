import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { useEffect } from 'react';
import { AccessibilityInfo } from 'react-native';

import ClinicLayout from '@/app/clinic/_layout';
import CloseLayout from '@/app/clinic/close/_layout';
import CloseTime from '@/app/clinic/close/index';
import ConflictCalendar from '@/app/clinic/conflict-calendar';
import ConflictTime from '@/app/clinic/conflict-time';
import Conflicts from '@/app/clinic/conflicts';
import Notify from '@/app/clinic/notify';
import type { StoredData } from '@/data/db/repository';
import { demoData } from '@/data/demo';
import { demoId } from '@/data/demoIds';
import { useData, type DataContextValue } from '@/data/store';
import { ScreenStack } from '@/features/navigation/ScreenStack';
import { appUnderTest, demoDatabase, visitIn, type DemoDatabase, type SaveFailedAnswer } from '@/testing/app.testing';

jest.mock('@/data/cloud/client');

// The endoscopy room closed today, Tuesday 15 December at 10:15: its two visits still to come conflict,
// Гончар Олег at 11:30 and Лисенко Ганна at 12:00. Their nearest free times are on Wednesday, 08:30 and 09:00.
const HONCHAR = 'Гончар Олег';
const LYSENKO = 'Лисенко Ганна';
const honchar = demoId('apt-4');
const lysenko = demoId('apt-5');
const AS_BOOKED = { startsAt: '2026-12-15T11:30:00+02:00', status: 'active' };
const LYSENKO_AS_BOOKED = { startsAt: '2026-12-15T12:00:00+02:00', status: 'active' };

/** The room closed for more than a year from tomorrow, so no visit of today has a free time to go to. */
const noRoomLater: StoredData = {
  ...demoData,
  closures: [
    {
      id: '00000000-0000-4000-8000-000000000001',
      roomId: demoId('room-endo'),
      kind: 'days',
      from: '2026-12-16',
      to: '2028-12-31',
    },
  ],
};

/** The live data as the root layout has it, to change the records under the open screen as a sync does. */
let liveData: DataContextValue | null = null;
afterEach(() => {
  liveData = null;
});
const LiveData = () => {
  const data = useData();
  useEffect(() => {
    liveData = data;
  }, [data]);
  return null;
};
const cancelElsewhere = (id: string) =>
  act(async () => {
    if (!liveData) throw new Error('The app has not drawn');
    await liveData.cancel(id);
  });

/** "Перенести записи" after closing the endoscopy room today, reached as she reaches it. */
const openConflicts = async (database: DemoDatabase, answer: SaveFailedAnswer = 'dismiss') => {
  const app = appUnderTest(database, answer);
  await renderRouter(
    {
      _layout: () => (
        <>
          <ScreenStack />
          <LiveData />
        </>
      ),
      // Where the save returns to: only where she lands matters here.
      settings: () => null,
      'clinic/_layout': ClinicLayout,
      'clinic/close/_layout': CloseLayout,
      'clinic/close/index': CloseTime,
      'clinic/conflicts': Conflicts,
      'clinic/conflict-time': ConflictTime,
      'clinic/conflict-calendar': ConflictCalendar,
      'clinic/notify': Notify,
    },
    { initialUrl: '/clinic/close', wrapper: app.wrapper },
  );
  await fireEvent.press(await screen.findByText('Ендоскопія'));
  await fireEvent.press(screen.getByText('Закрити ці дні'));
  await fireEvent.press(await screen.findByText('Далі — вибрати новий час'));
  await screen.findByText('Перенести записи');
  return app;
};

/** "Інший час" for one visit, at a time of the day it offers first. */
const chooseTime = async (patient: string, time: string) => {
  await fireEvent.press(screen.getByLabelText(`Інший час: ${patient}`));
  await fireEvent.press(await screen.findByText(time));
  await screen.findByText('Перенести записи');
};

const closuresIn = async (database: DemoDatabase) => (await database.read()).closures;

describe('a visit with no new time', () => {
  it('blocks the save until each such visit is cancelled', async () => {
    const database = await demoDatabase(noRoomLater);
    await openConflicts(database);
    const save = () => screen.getByRole('button', { name: 'Перенести обидва й закрити' });

    expect(screen.getByText(/^Без нового часу: 2 записи/)).toBeOnTheScreen();
    expect(save()).toBeDisabled();
    await fireEvent.press(save());
    expect(await closuresIn(database)).toHaveLength(1);

    await fireEvent.press(screen.getByLabelText(`Скасувати цей запис: ${HONCHAR}`));
    expect(screen.getByText(/^Без нового часу: 1 запис\./)).toBeOnTheScreen();
    expect(save()).toBeDisabled();

    await fireEvent.press(screen.getByLabelText(`Скасувати цей запис: ${LYSENKO}`));
    expect(screen.queryByText(/^Без нового часу/)).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Скасувати записи й закрити' }));

    expect(await closuresIn(database)).toHaveLength(2);
    expect((await visitIn(database, honchar)).status).toBe('cancelled');
    expect((await visitIn(database, lysenko)).status).toBe('cancelled');
  });
});

describe('cancelling one visit of the list', () => {
  it('cancels that visit at the save and moves the other', async () => {
    const database = await demoDatabase();
    await openConflicts(database);

    await fireEvent.press(screen.getByLabelText(`Скасувати цей запис: ${HONCHAR}`));
    expect(screen.getByText('буде скасовано')).toBeOnTheScreen();
    // Only a choice until the save.
    expect(await visitIn(database, honchar)).toMatchObject(AS_BOOKED);
    await fireEvent.press(screen.getByText('Перенести обидва й закрити'));

    expect((await visitIn(database, honchar)).status).toBe('cancelled');
    expect(await visitIn(database, lysenko)).toMatchObject({
      startsAt: '2026-12-16T09:00:00+02:00',
      status: 'active',
    });
  });

  it('gives the visit its new time back after "Не скасовувати"', async () => {
    const database = await demoDatabase();
    await openConflicts(database);

    await fireEvent.press(screen.getByLabelText(`Скасувати цей запис: ${HONCHAR}`));
    await fireEvent.press(screen.getByLabelText(`Не скасовувати: ${HONCHAR}`));
    expect(screen.queryByText('буде скасовано')).toBeNull();
    await fireEvent.press(screen.getByText('Перенести обидва й закрити'));

    expect(await visitIn(database, honchar)).toMatchObject({
      startsAt: '2026-12-16T08:30:00+02:00',
      status: 'active',
    });
  });
});

describe('"Інший час" for a visit of the list', () => {
  it('saves the time she chose', async () => {
    const database = await demoDatabase();
    await openConflicts(database);

    await chooseTime(HONCHAR, '13:15');
    await fireEvent.press(screen.getByText('Перенести обидва й закрити'));

    expect((await visitIn(database, honchar)).startsAt).toBe('2026-12-16T13:15:00+02:00');
    expect((await visitIn(database, lysenko)).startsAt).toBe('2026-12-16T09:00:00+02:00');
  });

  it('saves nothing when the chosen time passed while the failed save waited for her answer', async () => {
    const database = await demoDatabase();
    const { clock, saveFailed } = await openConflicts(database, 'retry');
    await fireEvent.press(screen.getByLabelText(`Скасувати цей запис: ${LYSENKO}`));
    await chooseTime(HONCHAR, '13:15');
    database.failNext();
    saveFailed.meanwhile = () => clock.set('2026-12-16T13:15:00+02:00');
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');

    await fireEvent.press(screen.getByText('Перенести обидва й закрити'));

    expect(saveFailed.count).toBe(1);
    expect(await screen.findByText('Цей час уже минув. Виберіть інший.')).toBeOnTheScreen();
    // The button greys out under her finger: TalkBack says why.
    expect(announce).toHaveBeenCalledWith(expect.stringMatching(/^Без нового часу: 1.запис\./));
    // Said once: the text's own live region would say it a second time.
    expect(announce.mock.calls.filter(([text]) => text.startsWith('Без нового часу'))).toHaveLength(1);
    expect(screen.getByText(/^Без нового часу/)).toHaveProp('accessibilityLiveRegion', 'none');
    expect(screen.getByRole('button', { name: 'Перенести обидва й закрити' })).toBeDisabled();
    expect(await closuresIn(database)).toEqual([]);
    expect(await visitIn(database, honchar)).toMatchObject(AS_BOOKED);
    expect(await visitIn(database, lysenko)).toMatchObject(LYSENKO_AS_BOOKED);
  });
});

describe('a visit leaving the list while its new time is chosen', () => {
  it('closes "Інший час" back to the list', async () => {
    await openConflicts(await demoDatabase());
    await fireEvent.press(screen.getByLabelText(`Інший час: ${HONCHAR}`));
    await screen.findByText('Вибрати день');

    await cancelElsewhere(honchar);

    expect(await screen.findByText('Перенести записи')).toBeOnTheScreen();
    expect(screen).toHavePathname('/clinic/conflicts');
    expect(screen.queryByLabelText(`Інший час: ${HONCHAR}`)).toBeNull();
  });

  it('closes the month and "Інший час" under it back to the list', async () => {
    await openConflicts(await demoDatabase());
    await fireEvent.press(screen.getByLabelText(`Інший час: ${HONCHAR}`));
    await fireEvent.press(await screen.findByText('Вибрати день'));

    await cancelElsewhere(honchar);

    expect(await screen.findByText('Перенести записи')).toBeOnTheScreen();
    expect(screen).toHavePathname('/clinic/conflicts');
  });
});

describe('leaving the list', () => {
  it('goes back without asking while the proposed times stand', async () => {
    await openConflicts(await demoDatabase());

    await fireEvent.press(screen.getByLabelText('Назад'));

    expect(await screen.findByText('Закрити ці дні')).toBeOnTheScreen();
    expect(screen.queryByText('Вийти без збереження?')).toBeNull();
  });

  it('asks before dropping a changed choice, and saves nothing', async () => {
    const database = await demoDatabase();
    await openConflicts(database);
    await fireEvent.press(screen.getByLabelText(`Скасувати цей запис: ${HONCHAR}`));

    await fireEvent.press(screen.getByLabelText('Назад'));
    await fireEvent.press(await screen.findByText('Ні, залишитися'));
    expect(screen.getByText('буде скасовано')).toBeOnTheScreen();

    await fireEvent.press(screen.getByLabelText('Назад'));
    await fireEvent.press(await screen.findByText('Так, вийти'));
    expect(await screen.findByText('Закрити ці дні')).toBeOnTheScreen();
    expect(await closuresIn(database)).toEqual([]);
    expect(await visitIn(database, honchar)).toMatchObject(AS_BOOKED);
  });
});
