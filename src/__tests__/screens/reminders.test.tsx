import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import Reminders from '@/app/reminders';
import VisitLayout from '@/app/visit/[id]/_layout';
import VisitCard from '@/app/visit/[id]/index';
import { demoData } from '@/data/demo';
import { ScreenStack } from '@/features/navigation/ScreenStack';
import { dayKeyOf } from '@/format/date';
import { appUnderTest, demoDatabase, type DemoDatabase } from '@/testing/app.testing';

jest.mock('@/data/cloud/client', () => ({
  countInCloud: () => Promise.reject(new Error('No cloud in a screen test')),
  readFromCloud: () => Promise.reject(new Error('No cloud in a screen test')),
  sendToCloud: () => Promise.reject(new Error('No cloud in a screen test')),
}));
jest.mock('@/features/calls/CallsProvider', () => ({ useCalls: () => ({ activeCall: null }) }));

// Two visits of tomorrow nobody has called about.
const [first, second] = demoData.appointments.filter(
  (item) => item.status === 'active' && item.reminder === null && dayKeyOf(item.startsAt) === '2026-12-16',
);
if (!first || !second) throw new Error('The demo day has no two visits of tomorrow to call about');
const nameOf = (patientId: string) => {
  const patient = demoData.patients.find(({ id }) => id === patientId);
  if (!patient) throw new Error('No patient of the visit');
  return patient.name;
};

const statusOf = async (database: DemoDatabase, id: string) =>
  (await database.read()).appointments.find((item) => item.id === id)?.status;

/** The reminder calls, and the first visit of the list cancelled from its card. */
const cancelFromReminders = async () => {
  const database = await demoDatabase();
  await renderRouter(
    {
      _layout: () => <ScreenStack />,
      index: () => null,
      reminders: Reminders,
      'visit/[id]/_layout': VisitLayout,
      'visit/[id]/index': VisitCard,
    },
    { initialUrl: '/reminders', wrapper: appUnderTest(database).wrapper },
  );
  await fireEvent.press(await screen.findByText(nameOf(first.patientId)));
  await fireEvent.press(await screen.findByText('Скасувати запис'));
  await fireEvent.press(await screen.findByText('Так, скасувати'));
  await screen.findByText(/^Запис .+ скасовано$/);
  return database;
};

describe('cancelling from the reminder calls', () => {
  it('comes back to the list without the visit, and "Відмінити" brings it back', async () => {
    const database = await cancelFromReminders();

    expect(screen).toHavePathname('/reminders');
    expect(screen.queryByText(nameOf(first.patientId))).toBeNull();
    await fireEvent.press(screen.getByText('Відмінити'));
    expect(await statusOf(database, first.id)).toBe('active');
    expect(screen.getByText(nameOf(first.patientId))).toBeOnTheScreen();
  });

  it('withdraws "Відмінити" at the next change, even one that was not saved', async () => {
    const database = await cancelFromReminders();
    database.failNext();

    await fireEvent.press(screen.getByLabelText(`Так, підтвердив: ${nameOf(second.patientId)}`));

    expect(screen.queryByText('Відмінити')).toBeNull();
    expect(await statusOf(database, first.id)).toBe('cancelled');
  });
});
