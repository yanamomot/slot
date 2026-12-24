import { describe, expect, it } from '@jest/globals';

import * as demo from '@/data/demo';

import { buildRemindersView } from '../remindersView';

const data = { ...demo, now: demo.DEMO_NOW };

describe('buildRemindersView', () => {
  it('calls the next working day: 2 of 7 confirmed on Wednesday (7.3)', () => {
    const view = buildRemindersView(data);
    expect(view?.day).toBe('2026-12-16');
    expect(view?.rows).toHaveLength(7);
    expect(view?.confirmed).toBe(2);
  });

  it('skips Sunday: on Saturday it calls Monday', () => {
    expect(buildRemindersView({ ...data, now: '2026-12-19T10:00:00+02:00' })?.day).toBe('2026-12-21');
  });

  it('has nobody to call when no room works, as before the first room or the restore', () => {
    expect(buildRemindersView({ ...data, rooms: [] })).toBeNull();
  });
});
