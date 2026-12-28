import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { changesFrom, revertOf } from '@/data/clinicChange';
import { appointments, closures, dailyBreaks, rooms, serviceAddons, services, workingHours } from '@/data/demo';
import { reportError } from '@/features/crashes/reportProblem';

import { readSavedChange, toggleCalled, writeSavedChange, type SavedChange } from '../savedChange';

const mockStore = new Map<string, string>();
jest.mock('expo-sqlite/kv-store', () => ({
  getItemSync: (key: string) => mockStore.get(key) ?? null,
  setItemSync: (key: string, value: string) => mockStore.set(key, value),
  removeItemSync: (key: string) => mockStore.delete(key),
}));
jest.mock('@/features/crashes/reportProblem', () => ({ reportError: jest.fn() }));

const before = { rooms, services, serviceAddons, workingHours, dailyBreaks, closures, appointments };
const [first] = appointments;
if (!first) throw new Error('The demo day has visits');
// A closed day and a cancelled visit, the shape of a change with moves.
const after = {
  ...before,
  closures: [{ id: 'c', roomId: null, kind: 'days' as const, from: '2026-12-16', to: '2026-12-16' }],
  appointments: appointments.map((item) => (item.id === first.id ? { ...item, status: 'cancelled' as const } : item)),
};
const saved: SavedChange = {
  visits: [first],
  offer: { text: '1 запис скасовано, усі кабінети закрито', detail: null },
  revert: revertOf(before, after),
  returnTo: '/settings',
  called: [],
};

describe('the kept list of whom to call', () => {
  beforeEach(() => {
    mockStore.clear();
    jest.mocked(reportError).mockClear();
  });

  it('is read back as written until it is forgotten', () => {
    expect(readSavedChange()).toBeNull();
    writeSavedChange(saved);
    expect(readSavedChange()).toEqual(saved);
    writeSavedChange(null);
    expect(readSavedChange()).toBeNull();
  });

  it('still takes the change back after a restart', () => {
    writeSavedChange(saved);
    const read = readSavedChange();
    if (!read) throw new Error('Nothing was kept');
    expect(changesFrom(read.revert.base, read.revert.next)(after)).toEqual(before);
  });

  it('keeps who has been called', () => {
    writeSavedChange(toggleCalled(saved, first.id));
    expect(readSavedChange()?.called).toEqual([first.id]);
  });

  it('takes the mark back on a second tap', () => {
    expect(toggleCalled(toggleCalled(saved, first.id), first.id).called).toEqual([]);
  });

  it('reads a list kept before the calls were marked', () => {
    const { called: _, ...older } = saved;
    mockStore.set('saved-change', JSON.stringify(older));
    expect(readSavedChange()).toEqual(saved);
  });

  it('reports and leaves out a list it cannot read', () => {
    mockStore.set('saved-change', '{"visits":1}');
    expect(readSavedChange()).toBeNull();
    expect(reportError).toHaveBeenCalledTimes(1);
  });
});
