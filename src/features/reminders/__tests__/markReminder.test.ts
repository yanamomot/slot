import { describe, expect, it, jest } from '@jest/globals';

import * as demo from '@/data/demo';
import type { useUndo } from '@/data/undo';
import type { DayRow } from '@/features/day/dayView';

import { markReminder } from '../markReminder';
import { buildRemindersView } from '../remindersView';

type Data = Parameters<typeof markReminder>[0];
type Offer = Parameters<ReturnType<typeof useUndo>['offerUndo']>[0];

const rowToCall = (): DayRow => {
  const view = buildRemindersView({ ...demo, now: demo.DEMO_NOW });
  const row = view?.rows.find((item) => item.appointment.reminder === null);
  if (!row) throw new Error('The demo day has nobody left to call');
  return row;
};

const fakeData = (saved: boolean) => {
  const offers: Offer[] = [];
  const data = {
    setReminder: jest.fn<Data['setReminder']>().mockResolvedValue(saved),
    restore: jest.fn<Data['restore']>().mockResolvedValue(true),
    offerUndo: (offer: Offer) => {
      offers.push(offer);
    },
  };
  return { data, offers };
};

describe('markReminder', () => {
  it('saves the mark and offers to take it back to the visit as it was', async () => {
    const row = rowToCall();
    const { data, offers } = fakeData(true);
    await markReminder(data, row, 'confirmed');

    expect(data.setReminder).toHaveBeenCalledWith(row.appointment.id, 'confirmed');
    expect(offers[0]?.text).toMatch(/: позначено «Підтвердив»$/);
    offers[0]?.undo();
    expect(data.restore).toHaveBeenCalledWith(row.appointment);
  });

  it('names the mark "Не взяв слухавку"', async () => {
    const { data, offers } = fakeData(true);
    await markReminder(data, rowToCall(), 'no_answer');
    expect(offers[0]?.text).toMatch(/«Не взяв слухавку»$/);
  });

  it('takes the mark off and says so', async () => {
    const row = rowToCall();
    const { data, offers } = fakeData(true);
    await markReminder(data, row, null);
    expect(data.setReminder).toHaveBeenCalledWith(row.appointment.id, null);
    expect(offers[0]?.text).toMatch(/: позначку прибрано$/);
  });

  it('offers nothing when the mark was not saved', async () => {
    const { data, offers } = fakeData(false);
    await markReminder(data, rowToCall(), 'confirmed');
    expect(offers).toHaveLength(0);
  });
});
