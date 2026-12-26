import { describe, expect, it } from '@jest/globals';

import { appointments, closures, dailyBreaks, rooms, services, workingHours } from '@/data/demo';
import type { ClinicState } from '@/data/types';

import { hoursChanged, hoursValid, newRoomDraft, roomDraftOf, withRoom } from '../room';

let serial = 0;
const newId = () => `new-${++serial}`;
const clinic: ClinicState = { rooms, services, serviceAddons: [], workingHours, dailyBreaks, closures, appointments };
const endo = rooms[0];
if (!endo) throw new Error('No demo room');

describe('room drafts (10.1–10.4)', () => {
  it('reads a room as saved and writes it back unchanged', () => {
    const draft = roomDraftOf(clinic, endo);
    expect(draft.hours[6]).toEqual({ start: '09:00', end: '12:00' });
    expect(draft.hours[7]).toBeUndefined();
    expect(draft.dailyBreak).toBeNull();
    const saved = withRoom(clinic, endo.id, draft, newId);
    expect(roomDraftOf(saved, endo)).toEqual(draft);
    // Saved again, every day keeps its row: nothing new to send to the cloud.
    expect(saved.workingHours.filter(({ roomId }) => roomId === endo.id).map(({ id }) => id)).toEqual(
      workingHours.filter(({ roomId }) => roomId === endo.id).map(({ id }) => id),
    );
  });

  it('starts a new room on a free colour with the usual hours', () => {
    const draft = newRoomDraft(rooms);
    expect(draft.color).toBe('teal');
    expect(Object.keys(draft.hours)).toEqual(['1', '2', '3', '4', '5']);
    const saved = withRoom(clinic, 'room-new', { ...draft, name: ' Гінекологія ' }, newId);
    expect(saved.rooms.at(-1)).toEqual({ id: 'room-new', name: 'Гінекологія', color: 'teal', hidden: false });
    expect(saved.dailyBreaks.at(-1)).toEqual({
      id: expect.stringMatching(/^new-/),
      roomId: 'room-new',
      weekday: 5,
      start: '12:00',
      end: '12:30',
    });
  });

  it('checks that every span ends after it starts and tells a change of hours', () => {
    const draft = roomDraftOf(clinic, endo);
    const later = { ...draft, hours: { ...draft.hours, 1: { start: '08:00', end: '13:00' } } };
    expect(hoursChanged(draft, later)).toBe(true);
    expect(hoursChanged(draft, { ...draft, name: 'Інша' })).toBe(false);
    expect(hoursValid(later)).toBe(true);
    expect(hoursValid({ ...draft, dailyBreak: { start: '13:00', end: '12:00' } })).toBe(false);
  });
});
