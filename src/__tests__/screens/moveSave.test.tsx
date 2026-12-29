import { describe, expect, it, jest } from '@jest/globals';
import { captureMessage } from '@sentry/react-native';
import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { AccessibilityInfo } from 'react-native';

import VisitLayout from '@/app/visit/[id]/_layout';
import MoveTime from '@/app/visit/[id]/time';
import { DEMO_NOW, demoData } from '@/data/demo';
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
// A visit of today that can still move, with a reminder answer that a move takes off and "Відмінити" brings back.
const visit = demoData.appointments.find((item) => canChange(item, DEMO_NOW) && dayKeyOf(item.startsAt) === today);
if (!visit) throw new Error('The demo day has no visit of today that can move');
const marked = {
  ...demoData,
  appointments: demoData.appointments.map((item) =>
    item.id === visit.id ? { ...item, reminder: 'confirmed' as const, reminderAt: DEMO_NOW } : item,
  ),
};

/** Step 2 of the move of `visit`, at the first free time of today, before "Перенести". */
const openMoveTime = async (database: DemoDatabase, answer: SaveFailedAnswer = 'dismiss') => {
  const app = appUnderTest(database, answer);
  await renderRouter(
    {
      _layout: () => <ScreenStack />,
      // The day she goes back to: only where she lands matters here.
      index: () => null,
      'visit/[id]/_layout': VisitLayout,
      'visit/[id]/time': MoveTime,
    },
    { initialUrl: `/visit/${visit.id}/time`, wrapper: app.wrapper },
  );
  // The free times of the visit's day, today.
  const [first] = await screen.findAllByText(/^\d\d:\d\d$/);
  const time = first && String(first.props.children);
  if (!time) throw new Error('No free time today');
  await fireEvent.press(first);
  return { ...app, time };
};

const visitIn = async (database: DemoDatabase) => {
  const found = (await database.read()).appointments.find(({ id }) => id === visit.id);
  if (!found) throw new Error('The visit is gone');
  return found;
};

describe('saving a move', () => {
  it('moves the visit, and "Відмінити" puts it back with its reminder answer', async () => {
    const database = await demoDatabase(marked);
    const { time } = await openMoveTime(database);

    await fireEvent.press(screen.getByText('Перенести'));

    expect(await screen.findByText(/перенесено на$/)).toBeOnTheScreen();
    expect(await visitIn(database)).toMatchObject({ startsAt: `${today}T${time}:00+02:00`, reminder: null });
    await fireEvent.press(screen.getByText('Відмінити'));
    expect(await visitIn(database)).toMatchObject({
      startsAt: visit.startsAt,
      reminder: 'confirmed',
      reminderAt: DEMO_NOW,
    });
  });

  it('stays on the step with the visit as it was when the phone could not save', async () => {
    const database = await demoDatabase();
    const { saveFailed } = await openMoveTime(database, 'dismiss');
    database.failNext();

    await fireEvent.press(screen.getByText('Перенести'));

    expect(saveFailed.count).toBe(1);
    expect(screen.queryByText(/перенесено на$/)).toBeNull();
    expect((await visitIn(database)).startsAt).toBe(visit.startsAt);
    expect(screen.getByText('Перенести · дата й час')).toBeOnTheScreen();
  });

  it('does not move to a time that passed while the failed save waited for her answer', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    const database = await demoDatabase();
    const { clock, saveFailed, time } = await openMoveTime(database, 'retry');
    database.failNext();
    saveFailed.meanwhile = () => clock.set(`${today}T${time}:00+02:00`);

    await fireEvent.press(screen.getByText('Перенести'));

    expect(saveFailed.count).toBe(1);
    expect(screen.queryByText(/перенесено на$/)).toBeNull();
    expect((await visitIn(database)).startsAt).toBe(visit.startsAt);
    expect(await screen.findByText('Цей час уже минув. Виберіть інший.')).toBeOnTheScreen();
    expect(announce).toHaveBeenCalledWith('Цей час уже минув. Виберіть інший.');
    expect(captureMessage).toHaveBeenCalledWith('A change was dropped as outdated: move', 'error');
  });
});
