import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { useEffect } from 'react';
import { AccessibilityInfo, Text } from 'react-native';

import VisitLayout from '@/app/visit/[id]/_layout';
import VisitAddons from '@/app/visit/[id]/addons';
import VisitCard from '@/app/visit/[id]/index';
import MoveManual from '@/app/visit/[id]/manual';
import MoveService from '@/app/visit/[id]/service';
import MoveTime from '@/app/visit/[id]/time';
import { pickOf } from '@/data/addons';
import type { StoredData } from '@/data/db/repository';
import { demoData } from '@/data/demo';
import { demoId } from '@/data/demoIds';
import { useData, type DataContextValue } from '@/data/store';
import { ScreenStack } from '@/features/navigation/ScreenStack';
import { appUnderTest, demoDatabase, visitIn, type DemoDatabase, type SaveFailedAnswer } from '@/testing/app.testing';

jest.mock('@/data/cloud/client');

// Gastroscopies of the demo, 30 minutes and 1800 грн: the biopsy adds 15 minutes and 400 грн.
// Tomorrow at 11:00, free until 12:00, so the longer visit still fits.
const fits = demoId('apt-wed-4');
// Today at 11:30, with the next visit of the room at 12:00.
const tight = demoId('apt-4');
// Monday, a day gone by.
const past = demoId('apt-mon-1');

const plain = { durationMin: 30, priceKop: 180_000, addons: [] };

/** The demo with the biopsy on the past visit, and on the same visit cancelled. */
const withBiopsy = (status: 'active' | 'cancelled'): StoredData => {
  const biopsy = demoData.serviceAddons.find(({ id }) => id === demoId('addon-biopsy'));
  if (!biopsy) throw new Error('The demo has no biopsy');
  return {
    ...demoData,
    appointments: demoData.appointments.map((item) =>
      item.id === past ? { ...item, status, addons: [pickOf(biopsy)], durationMin: 45, priceKop: 220_000 } : item,
    ),
  };
};

/** The live data as the root layout has it, to change the records under the open screen as a sync does. */
let liveData: DataContextValue | null = null;
afterEach(() => {
  liveData = null;
  // The preset's announceForAccessibility is a mock already: a spy on it is that mock, which a restore
  // does not empty, so each test counts only what it heard itself.
  jest.clearAllMocks();
  jest.restoreAllMocks();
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

/** The card of a visit, with the add-ons screen it opens. */
const openCard = async (database: DemoDatabase, id: string, answer: SaveFailedAnswer = 'dismiss') => {
  const app = appUnderTest(database, answer);
  await renderRouter(
    {
      _layout: () => (
        <>
          <ScreenStack />
          <LiveData />
        </>
      ),
      // The day she goes back to: only where she lands matters here.
      index: () => null,
      'visit/[id]/_layout': VisitLayout,
      'visit/[id]/index': VisitCard,
      'visit/[id]/addons': VisitAddons,
      'visit/[id]/service': MoveService,
      'visit/[id]/time': MoveTime,
      'visit/[id]/manual': MoveManual,
      // The room's hours, opened from the move: only whether she stays on it matters here.
      'clinic/room/[id]': () => <Text>Години кабінету</Text>,
    },
    { initialUrl: '/', wrapper: app.wrapper },
  );
  // Opened from the day, as she opens it: the day stays under the card.
  await act(() => router.push(`/visit/${id}`));
  await screen.findByText('Запис');
  return app;
};

/** The add-ons of a visit that has none yet, with the biopsy ticked. */
const tickBiopsy = async (database: DemoDatabase, id: string) => {
  const app = await openCard(database, id);
  await fireEvent.press(screen.getByText('Додати доповнення'));
  await fireEvent.press(await screen.findByText('Біопсія'));
  return app;
};

const biopsyBox = () => screen.getByRole('checkbox', { name: /Біопсія/ });

describe('a longer visit that no longer fits', () => {
  it('saves nothing after "Повернутись" and keeps the tick', async () => {
    const database = await demoDatabase();
    await tickBiopsy(database, tight);
    await fireEvent.press(screen.getByText('Зберегти'));

    await fireEvent.press(await screen.findByText('Повернутись'));

    expect(screen.queryByText('Не вміщається в час')).toBeNull();
    expect(biopsyBox()).toBeChecked();
    expect(screen.queryByText('Відмінити')).toBeNull();
    expect(await visitIn(database, tight)).toMatchObject(plain);
  });
});

/** The demo with time the endoscopy room does not work tomorrow from `start` to 12:00. */
const notWorkingFrom = (kind: 'break' | 'closure', start: string): StoredData => {
  const span = { id: demoId('wh-endo-3'), roomId: demoId('room-endo'), start, end: '12:00' };
  return kind === 'break'
    ? { ...demoData, dailyBreaks: [...demoData.dailyBreaks, { ...span, weekday: 3 }] }
    : { ...demoData, closures: [{ ...span, kind: 'time', day: '2026-12-16' }] };
};

describe('a longer visit that grows into time the room does not work', () => {
  it.each(['break', 'closure'] as const)('asks first about a %s, and saves on "Зберегти все одно"', async (kind) => {
    const database = await demoDatabase(notWorkingFrom(kind, '11:40'));
    await tickBiopsy(database, fits);

    await fireEvent.press(screen.getByText('Зберегти'));

    expect(await screen.findByText('Не вміщається в час')).toBeOnTheScreen();
    const what = kind === 'break' ? 'перерву' : 'закритий час';
    expect(
      screen.getByText(new RegExp(`триватиме 45 хв і накладеться на ${what} \\(11:40–12:00\\)\\.`)),
    ).toBeOnTheScreen();
    expect(await visitIn(database, fits)).toMatchObject(plain);
    await fireEvent.press(screen.getByText('Зберегти все одно'));
    expect(await screen.findByText('Доповнення змінено')).toBeOnTheScreen();
    expect(await visitIn(database, fits)).toMatchObject({ durationMin: 45, priceKop: 220_000 });
  });

  it.each(['break', 'closure'] as const)('saves at once when it ends exactly as a %s starts', async (kind) => {
    const database = await demoDatabase(notWorkingFrom(kind, '11:45'));
    await tickBiopsy(database, fits);

    await fireEvent.press(screen.getByText('Зберегти'));

    expect(await screen.findByText('Доповнення змінено')).toBeOnTheScreen();
    expect(screen.queryByText('Не вміщається в час')).toBeNull();
    expect(await visitIn(database, fits)).toMatchObject({ durationMin: 45 });
  });
});

/** "Перенести на інший час" from the add-ons of the visit on screen, with the biopsy ticked. */
const moveWithBiopsy = async () => {
  await fireEvent.press(screen.getByText('Зберегти'));
  await fireEvent.press(await screen.findByText('Перенести на інший час'));
  await screen.findByText('Перенести · дата й час');
};

describe('"Перенести на інший час" instead of a visit that does not fit', () => {
  it('offers the free time for the longer visit and saves nothing by itself', async () => {
    const database = await demoDatabase();
    await tickBiopsy(database, tight);

    await moveWithBiopsy();

    // 11:30, where it stands, holds 30 minutes and not 45: the next visit of the room is at 12:00.
    expect(screen.getByRole('radio', { name: '11:00' })).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: '12:45' })).toBeOnTheScreen();
    expect(screen.queryByRole('radio', { name: '11:30' })).toBeNull();
    expect(await visitIn(database, tight)).toMatchObject(plain);
  });

  it('moves the visit with the add-ons, and "Відмінити" takes both back', async () => {
    const database = await demoDatabase();
    await tickBiopsy(database, tight);
    await moveWithBiopsy();

    await fireEvent.press(screen.getByRole('radio', { name: '12:45' }));
    expect(screen.getByText(/2\s200 ₴/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Перенести'));

    expect(await screen.findByText(/перенесено на$/)).toBeOnTheScreen();
    expect(await visitIn(database, tight)).toMatchObject({
      startsAt: '2026-12-15T12:45:00+02:00',
      durationMin: 45,
      priceKop: 220_000,
      addons: [{ id: demoId('addon-biopsy') }],
    });
    await fireEvent.press(screen.getByText('Відмінити'));
    expect(await visitIn(database, tight)).toMatchObject({ ...plain, startsAt: '2026-12-15T11:30:00+02:00' });
  });

  it('goes back to the card, not to the ticks, and leaves the visit as it was', async () => {
    const database = await demoDatabase();
    await tickBiopsy(database, tight);
    await moveWithBiopsy();

    await fireEvent.press(screen.getByLabelText('Назад'));

    expect(await screen.findByText('Додати доповнення')).toBeOnTheScreen();
    expect(screen.queryByRole('checkbox', { name: /Біопсія/ })).toBeNull();
    expect(await visitIn(database, tight)).toMatchObject(plain);
  });

  it('moves the visit’s own procedure, not one picked in a move left unsaved', async () => {
    const database = await demoDatabase();
    await openCard(database, tight);
    await fireEvent.press(screen.getByText('Перенести'));
    await fireEvent.press(await screen.findByText('Гастро + колоно'));
    await fireEvent.press(screen.getByLabelText('Назад'));
    await fireEvent.press(await screen.findByText('Додати доповнення'));
    await fireEvent.press(await screen.findByText('Біопсія'));

    await moveWithBiopsy();
    await fireEvent.press(screen.getByRole('radio', { name: '12:45' }));
    await fireEvent.press(screen.getByText('Перенести'));

    expect(await visitIn(database, tight)).toMatchObject({
      serviceId: demoId('svc-gastro'),
      durationMin: 45,
      addons: [{ id: demoId('addon-biopsy') }],
    });
  });
});

describe('saving other add-ons', () => {
  it('restores the old length and price on "Відмінити"', async () => {
    const database = await demoDatabase();
    await tickBiopsy(database, fits);

    await fireEvent.press(screen.getByText('Зберегти'));

    expect(await screen.findByText('Доповнення змінено')).toBeOnTheScreen();
    expect(await visitIn(database, fits)).toMatchObject({
      durationMin: 45,
      priceKop: 220_000,
      addons: [{ id: demoId('addon-biopsy') }],
    });
    await fireEvent.press(screen.getByText('Відмінити'));
    expect(await visitIn(database, fits)).toMatchObject(plain);
  });

  it('stays with the tick when the phone could not save, and saves on the next tap', async () => {
    const database = await demoDatabase();
    const { saveFailed } = await tickBiopsy(database, fits);
    database.failNext();

    await fireEvent.press(screen.getByText('Зберегти'));

    expect(saveFailed.count).toBe(1);
    expect(screen.queryByText('Доповнення змінено')).toBeNull();
    expect(biopsyBox()).toBeChecked();
    expect(await visitIn(database, fits)).toMatchObject(plain);
    await fireEvent.press(screen.getByText('Зберегти'));
    expect(await screen.findByText('Доповнення змінено')).toBeOnTheScreen();
    expect(await visitIn(database, fits)).toMatchObject({ durationMin: 45, priceKop: 220_000 });
  });
});

describe('a visit cancelled while its add-ons are open', () => {
  it('leaves to the card, which says so', async () => {
    const database = await demoDatabase();
    await tickBiopsy(database, fits);

    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    await cancelElsewhere(fits);

    expect(await screen.findByText('Запис скасовано')).toBeOnTheScreen();
    // The card's banner mounts with it and stays silent: TalkBack is told why the screen changed.
    expect(announce.mock.calls.filter(([text]) => text.startsWith('Запис скасовано'))).toEqual([
      ['Запис скасовано. Доповнення не збережено.'],
    ]);
    expect(screen.queryByText('Зберегти')).toBeNull();
    expect(await visitIn(database, fits)).toMatchObject(plain);
    // The card she came from, not a second one over it: "Назад" goes on to the day.
    await fireEvent.press(screen.getByLabelText('Назад'));
    expect(screen).toHavePathname('/');
  });
});

describe('a visit cancelled while its new time is chosen', () => {
  it('goes back to the card it came from', async () => {
    await openCard(await demoDatabase(), fits);
    await act(() => router.push(`/visit/${fits}/time`));
    await screen.findByText('Перенести · дата й час');
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');

    await cancelElsewhere(fits);

    expect(await screen.findByText('Запис скасовано')).toBeOnTheScreen();
    expect(announce.mock.calls.filter(([text]) => text === 'Запис скасовано.')).toHaveLength(1);
    await fireEvent.press(screen.getByLabelText('Назад'));
    expect(screen).toHavePathname('/');
  });

  it('is left once, from the screen in front, when "Інший час вручну" is open over it', async () => {
    await openCard(await demoDatabase(), fits);
    await act(() => router.push(`/visit/${fits}/time`));
    await act(() => router.push(`/visit/${fits}/manual`));
    await screen.findByText('Час вручну');
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');

    await cancelElsewhere(fits);

    expect(await screen.findByText('Запис скасовано')).toBeOnTheScreen();
    expect(announce.mock.calls.filter(([text]) => text === 'Запис скасовано.')).toHaveLength(1);
    await fireEvent.press(screen.getByLabelText('Назад'));
    expect(screen).toHavePathname('/');
  });
  it('leaves her on the room she opened from the move, under which the move screen closes', async () => {
    await openCard(await demoDatabase(), fits);
    await act(() => router.push(`/visit/${fits}/time`));
    await screen.findByText('Перенести · дата й час');
    await act(() => router.push('/clinic/room/x'));
    await screen.findByText('Години кабінету');

    await cancelElsewhere(fits);

    expect(screen).toHavePathname('/clinic/room/x');
    expect(screen.getByText('Години кабінету')).toBeOnTheScreen();

    // Back from the room, the move screen leaves then, once, and the card says why.
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    await act(() => router.back());
    expect(await screen.findByText('Запис скасовано')).toBeOnTheScreen();
    expect(screen).toHavePathname(`/visit/${fits}`);
    expect(announce.mock.calls.filter(([text]) => text.startsWith('Запис'))).toEqual([['Запис скасовано.']]);
    await fireEvent.press(screen.getByLabelText('Назад'));
    expect(screen).toHavePathname('/');
  });
});

describe('the visit no longer to be changed', () => {
  it('says only that the visit is cancelled when no add-on was ticked', async () => {
    await openCard(await demoDatabase(), fits);
    await fireEvent.press(screen.getByText('Додати доповнення'));
    await screen.findByText('Біопсія');
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');

    await cancelElsewhere(fits);

    expect(await screen.findByText('Запис скасовано')).toBeOnTheScreen();
    expect(announce.mock.calls.filter(([text]) => text.startsWith('Запис'))).toEqual([['Запис скасовано.']]);
  });

  it('says why the move closed when its day passed while it was open', async () => {
    const { clock } = await openCard(await demoDatabase(), fits);
    await act(() => router.push(`/visit/${fits}/time`));
    await screen.findByText('Перенести · дата й час');
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');

    // The visit is on Wednesday 16 December; the phone stayed open into Thursday.
    await act(() => clock.set('2026-12-17T08:00:00+02:00'));

    expect(await screen.findByText('Запис')).toBeOnTheScreen();
    expect(announce.mock.calls.filter(([text]) => text.startsWith('Запис'))).toEqual([
      ['Запис уже не можна перенести.'],
    ]);
  });
});

describe('leaving the add-ons', () => {
  it('goes back to the card without asking when nothing was ticked', async () => {
    await openCard(await demoDatabase(), fits);
    await fireEvent.press(screen.getByText('Додати доповнення'));

    await fireEvent.press(await screen.findByText('Біопсія'));
    await fireEvent.press(screen.getByText('Біопсія'));
    await fireEvent.press(screen.getByLabelText('Назад'));

    expect(await screen.findByText('Додати доповнення')).toBeOnTheScreen();
    expect(screen.queryByText('Вийти без збереження?')).toBeNull();
  });

  it('asks before dropping changed ticks, and saves nothing', async () => {
    const database = await demoDatabase();
    await tickBiopsy(database, fits);

    await fireEvent.press(screen.getByLabelText('Назад'));
    await fireEvent.press(await screen.findByText('Ні, залишитися'));
    expect(biopsyBox()).toBeChecked();

    await fireEvent.press(screen.getByLabelText('Назад'));
    await fireEvent.press(await screen.findByText('Так, вийти'));
    expect(await screen.findByText('Додати доповнення')).toBeOnTheScreen();
    expect(await visitIn(database, fits)).toMatchObject(plain);
  });
});

describe('add-ons on the visit card', () => {
  it('can still be changed for a visit of a day gone by', async () => {
    await openCard(await demoDatabase(withBiopsy('active')), past);

    await fireEvent.press(screen.getByText('Змінити доповнення'));

    expect(await screen.findByRole('checkbox', { name: /Біопсія/ })).toBeChecked();
  });

  it('cannot be changed for a cancelled visit', async () => {
    await openCard(await demoDatabase(withBiopsy('cancelled')), past);

    expect(screen.getByText('Запис скасовано')).toBeOnTheScreen();
    expect(screen.queryByText('Змінити доповнення')).toBeNull();
    expect(screen.queryByText('Додати доповнення')).toBeNull();
  });
});
