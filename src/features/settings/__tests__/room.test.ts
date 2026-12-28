import { describe, expect, it } from '@jest/globals';

import { appointments, closures, dailyBreaks, rooms, services, workingHours } from '@/data/demo';
import type { ClinicState } from '@/data/types';

import {
  addBreak,
  breakFaults,
  copyAllowed,
  copyDay,
  dayValid,
  hoursChanged,
  hoursBlocker,
  hoursFault,
  closedDayOf,
  newRoomDraft,
  openDay,
  removeBreak,
  roomChanged,
  roomDraftOf,
  setBreak,
  setDayOff,
  setHours,
  withRoom,
  type RoomDraft,
} from '../room';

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
    expect(draft.breaks).toEqual({});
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
    const newBreaks = saved.dailyBreaks.filter(({ roomId }) => roomId === 'room-new');
    expect(newBreaks.map(({ weekday }) => weekday)).toEqual([1, 2, 3, 4, 5]);
    expect(newBreaks[0]).toEqual({
      id: expect.stringMatching(/^new-/),
      roomId: 'room-new',
      weekday: 1,
      start: '12:00',
      end: '12:30',
    });
  });

  it('checks that every span ends after it starts and tells a change of hours', () => {
    const draft = roomDraftOf(clinic, endo);
    const later = { ...draft, hours: { ...draft.hours, 1: { start: '08:00', end: '13:00' } } };
    expect(hoursChanged(draft, later)).toBe(true);
    expect(hoursChanged(draft, { ...draft, name: 'Інша' })).toBe(false);
    expect(hoursBlocker(later)).toBeNull();
    expect(hoursBlocker({ ...draft, breaks: { 1: [{ start: '13:00', end: '12:00' }] } })).toBe(
      'Виправте час, позначений червоним: Пн',
    );
  });

  it('names every day whose time is wrong, the hours or a break', () => {
    const draft = roomDraftOf(clinic, endo);
    const wrong = {
      ...draft,
      hours: { ...draft.hours, 6: { start: '12:00', end: '08:00' } },
      breaks: { ...draft.breaks, 1: [{ start: '13:00', end: '12:00' }] },
    };
    expect(hoursFault(wrong, 6)).toBe(true);
    expect(hoursFault(wrong, 1)).toBe(false);
    expect(hoursFault(wrong, 7)).toBe(false);
    expect(hoursBlocker(wrong)).toBe('Виправте час, позначений червоним: Пн, Сб');
  });
});

const HOURS = { start: '09:00', end: '15:00' };
const LUNCH = { start: '12:00', end: '12:30' };
const TEA = { start: '10:00', end: '10:15' };
/** Monday and Tuesday at work, Monday with two breaks; the rest of the week off. */
const week: RoomDraft = {
  name: 'Тест',
  color: 'blue',
  hours: { 1: HOURS, 2: { start: '08:00', end: '11:00' } },
  breaks: { 1: [TEA, LUNCH] },
};

describe('breaks of each day', () => {
  it('reads every break of a weekday and saves each as its own row, keeping their ids', () => {
    const us = rooms[1];
    if (!us) throw new Error('No second demo room');
    const draft = roomDraftOf(clinic, us);
    expect(draft.breaks[2]).toEqual([{ start: '12:30', end: '13:30' }]);
    const twice = { ...draft, breaks: { ...draft.breaks, 2: [TEA, { start: '12:30', end: '13:30' }] } };
    const saved = withRoom(clinic, us.id, twice, newId);
    const tuesday = saved.dailyBreaks.filter(({ roomId, weekday }) => roomId === us.id && weekday === 2);
    expect(tuesday.map(({ start }) => start)).toEqual(['10:00', '12:30']);
    expect(tuesday[0]?.id).toBe(dailyBreaks.find(({ weekday }) => weekday === 2)?.id);
    expect(roomDraftOf(saved, us).breaks[2]).toEqual([TEA, { start: '12:30', end: '13:30' }]);
    expect(hoursChanged(draft, twice)).toBe(true);
  });

  it('adds a break at the usual time, or in the first gap that fits, and refuses a full day', () => {
    expect(addBreak({ ...week, breaks: {} }, 1).breaks[1]).toEqual([LUNCH]);
    expect(addBreak(week, 1).breaks[1]).toEqual([TEA, LUNCH, { start: '12:30', end: '13:00' }]);
    const onlyTea = { ...week, breaks: { 1: [TEA] } };
    expect(addBreak(onlyTea, 1).breaks[1]).toEqual([TEA, { start: '10:15', end: '10:45' }]);
    const tuesday = addBreak(week, 2);
    expect(tuesday.breaks[2]).toEqual([{ start: '08:00', end: '08:30' }]);
    const full = { ...week, hours: { 3: { start: '12:00', end: '12:30' } }, breaks: { 3: [LUNCH] } };
    expect(addBreak(full, 3)).toBe(full);
    expect(addBreak(week, 7)).toBe(week);
  });

  it('removes one break and takes all of them with a day off', () => {
    expect(removeBreak(week, 1, 0).breaks[1]).toEqual([LUNCH]);
    const off = setDayOff(week, 1);
    expect(off.hours[1]).toBeUndefined();
    expect(off.breaks[1]).toBeUndefined();
  });

  it('opens a day off with the hours and breaks of the working day before it', () => {
    const wednesday = openDay(week, 3);
    expect(wednesday.hours[3]).toEqual(week.hours[2]);
    expect(wednesday.breaks[3]).toBeUndefined();
    const tuesday = openDay(setDayOff(week, 2), 2);
    expect(tuesday.hours[2]).toEqual(HOURS);
    expect(tuesday.breaks[2]).toEqual([TEA, LUNCH]);
  });

  it('gives a day made a day off by mistake its own hours and breaks back', () => {
    const shifted = setHours(week, 1, { start: '08:00', end: '14:00' });
    const kept = closedDayOf(shifted, 1);
    expect(kept).toEqual({ hours: { start: '08:00', end: '14:00' }, breaks: [TEA, LUNCH] });
    const reopened = openDay(setDayOff(shifted, 1), 1, kept);
    expect(reopened.hours[1]).toEqual({ start: '08:00', end: '14:00' });
    expect(reopened.breaks[1]).toEqual([TEA, LUNCH]);
    // Nothing kept for a day that was off already.
    expect(closedDayOf(week, 7)).toBeUndefined();
  });

  it('refuses breaks that overlap, end before they start, or fall outside the hours', () => {
    expect(dayValid(week, 1)).toBe(true);
    expect(dayValid({ ...week, breaks: { 1: [LUNCH, { start: '12:15', end: '12:45' }] } }, 1)).toBe(false);
    expect(dayValid({ ...week, breaks: { 1: [{ start: '12:30', end: '12:00' }] } }, 1)).toBe(false);
    expect(dayValid({ ...week, breaks: { 1: [{ start: '14:45', end: '15:15' }] } }, 1)).toBe(false);
    expect(dayValid(week, 7)).toBe(true);
    const overlapping = { ...week, breaks: { 1: [TEA, LUNCH, { start: '12:15', end: '12:45' }] } };
    expect(breakFaults(overlapping, 1)).toEqual([false, true, true]);
  });

  it('keeps the order of breaks while one is edited, and saves them in time order', () => {
    const edited = setBreak(week, 1, 0, { start: '13:00', end: '13:15' });
    expect(edited.breaks[1]).toEqual([{ start: '13:00', end: '13:15' }, LUNCH]);
    const saved = withRoom(clinic, 'room-new', edited, newId).dailyBreaks.filter(({ roomId }) => roomId === 'room-new');
    expect(saved.map(({ start }) => start)).toEqual(['12:00', '13:00']);
  });
});

describe('copyDay', () => {
  const both = { hours: true, breaks: true };

  it('gives every break of the day to each day picked', () => {
    const copied = copyDay(week, 1, [3, 4], both);
    expect(copied.hours[3]).toEqual(HOURS);
    expect(copied.breaks[4]).toEqual([TEA, LUNCH]);
    expect(copied.hours[1]).toEqual(HOURS);
  });

  it('replaces what a picked day had instead of adding to it', () => {
    const withOwn = { ...week, breaks: { ...week.breaks, 2: [{ start: '09:00', end: '09:30' }] } };
    expect(copyDay(withOwn, 1, [2], both).breaks[2]).toEqual([TEA, LUNCH]);
    expect(copyDay(withOwn, 1, [2], { hours: true, breaks: false }).breaks[2]).toEqual([
      { start: '09:00', end: '09:30' },
    ]);
  });

  it('copied breaks outside the day hours make it invalid', () => {
    const copied = copyDay(week, 1, [2], { hours: false, breaks: true });
    expect(copied.hours[2]).toEqual({ start: '08:00', end: '11:00' });
    expect(dayValid(copied, 2)).toBe(false);
    expect(hoursBlocker(copied)).toBe('Виправте час, позначений червоним: Вт');
  });

  it('leaves a day off as it is when only breaks are copied, and says it cannot take them', () => {
    const copied = copyDay(week, 1, [6], { hours: false, breaks: true });
    expect(copied.hours[6]).toBeUndefined();
    expect(copied.breaks[6]).toBeUndefined();
    expect(copyAllowed(week, 6, { hours: false, breaks: true })).toBe(false);
    expect(copyAllowed(week, 6, both)).toBe(true);
    expect(copyAllowed(week, 2, { hours: false, breaks: true })).toBe(true);
  });
});

describe('roomChanged', () => {
  const draft = newRoomDraft([]);

  it('is false for the same room, spaces around the name aside', () => {
    expect(roomChanged(draft, { ...draft, name: '  ' })).toBe(false);
  });

  it('sees a new name, colour or hours', () => {
    expect(roomChanged(draft, { ...draft, name: 'УЗІ' })).toBe(true);
    expect(roomChanged(draft, { ...draft, color: 'pink' })).toBe(true);
    expect(roomChanged(draft, setDayOff(draft, 1))).toBe(true);
  });
});
