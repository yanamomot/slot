import { describe, expect, it } from '@jest/globals';

import { DEMO_NOW, appointments, closures, dailyBreaks, services, workingHours } from '@/data/demo';
import type { Appointment, Service } from '@/data/types';
import { NBSP } from '@/format/text';

import {
  chosenSlot,
  stillFree,
  finishLabel,
  repeatsOf,
  repeatWarning,
  shownTimes,
  suggestionText,
  timeStepView,
} from '../timeStep';
import { demoId } from '@/data/demoIds';

const data = { appointments, dailyBreaks, workingHours, closures };
const TODAY = '2026-12-15';

const service = (id: string): Service => {
  const found = services.find((item) => item.id === id);
  if (!found) throw new Error(`No service ${id}`);
  return found;
};
const gastro = service(demoId('svc-gastro'));
const abdomen = service(demoId('svc-us-abdomen'));

describe('step 3', () => {
  it('suggests the first free time from now (2.4)', () => {
    expect(timeStepView(data, gastro, TODAY, DEMO_NOW, null, [], undefined)).toEqual({
      kind: 'times',
      free: ['11:00', '12:45', '13:15'],
      suggestion: { kind: 'nearest', slot: { day: TODAY, time: '11:00' } },
    });
  });

  it('suggests the window right after the previous procedure of the patient (2.5)', () => {
    const first = { service: gastro, slot: { day: TODAY, time: '11:00' } };
    const view = timeStepView(data, abdomen, TODAY, DEMO_NOW, null, [first], first);
    expect(view).toMatchObject({
      kind: 'times',
      suggestion: { kind: 'after', slot: { day: TODAY, time: '11:45' } },
    });
  });

  it('looks for the nearest free time after a full day (4.3)', () => {
    expect(timeStepView(data, gastro, '2026-12-19', DEMO_NOW, null, [], undefined)).toEqual({
      kind: 'times',
      free: [],
      suggestion: { kind: 'nearest', slot: { day: '2026-12-21', time: '08:00' } },
    });
  });

  it('says when the room has no working hours at all', () => {
    const closed = { ...data, workingHours: workingHours.filter(({ roomId }) => roomId !== demoId('room-us')) };
    expect(timeStepView(closed, abdomen, TODAY, DEMO_NOW, null, [], undefined)).toEqual({ kind: 'no_hours' });
  });

  it('finds the visits to the same procedure that day as a possible repeat', () => {
    expect(repeatsOf(appointments, demoId('pt-koval'), demoId('svc-gastro'), TODAY).map(({ id }) => id)).toEqual([
      demoId('apt-1'),
    ]);
    expect(repeatsOf(appointments, demoId('pt-koval'), demoId('svc-colono'), TODAY)).toEqual([]);
    expect(repeatsOf(appointments, demoId('pt-koval'), demoId('svc-gastro'), '2026-12-16')).toEqual([]);
  });

  it('names every repeat, with no gender and no case of the service name', () => {
    const [first] = repeatsOf(appointments, demoId('pt-koval'), demoId('svc-gastro'), TODAY);
    if (!first) throw new Error('No repeat in the demo data');
    const later = { ...first, id: 'apt-later', startsAt: first.startsAt.replace('08:00', '11:00') };
    expect(repeatWarning('Коваль Ірина', gastro, TODAY, TODAY, [first, later])).toEqual({
      lead: 'Коваль Ірина вже має запис на сьогодні',
      rest: ': гастроскопія о\u00A008:00 і об\u00A011:00. Перевірте, чи це не повтор.',
    });
    expect(repeatWarning('Коваль Ірина', gastro, '2026-12-17', TODAY, [first]).lead).toBe(
      'Коваль Ірина вже має запис на четвер, 17\u00A0грудня',
    );
  });
});

describe('step 3 texts', () => {
  it('names the suggestion by the procedure number, never by its name', () => {
    expect(suggestionText({ kind: 'after', slot: { day: TODAY, time: '11:45' } }, TODAY, 1)).toEqual({
      label: 'Найближче після першої процедури',
      value: '11:45',
    });
    expect(suggestionText({ kind: 'nearest', slot: { day: TODAY, time: '11:00' } }, TODAY, 0).value).toBe(
      `Сьогодні об${NBSP}11:00`,
    );
  });

  it('labels the last button by how many procedures are booked', () => {
    expect([1, 2, 3].map(finishLabel)).toEqual(['Записати', 'Записати обидві', 'Записати всі']);
  });

  it('adds a time set by hand to the free times in order', () => {
    const view = { kind: 'times' as const, free: ['09:00', '10:00'], suggestion: null };
    expect(shownTimes(view, { day: TODAY, time: '09:20' })).toEqual(['09:00', '09:20', '10:00']);
    expect(shownTimes(view, { day: TODAY, time: '10:00' })).toEqual(['09:00', '10:00']);
    expect(shownTimes({ kind: 'no_hours' }, null)).toEqual([]);
  });
});

describe("step 3 and the patient's saved visits", () => {
  const koval = demoId('pt-koval');
  const [sample] = appointments;
  if (!sample) throw new Error('No demo visit');
  // Booked before in the endoscopy room, 11:00–11:30.
  const saved: Appointment = {
    ...sample,
    id: 'saved',
    patientId: koval,
    serviceId: gastro.id,
    roomId: gastro.roomId,
    startsAt: '2026-12-15T11:00:00+02:00',
    durationMin: 30,
    attended: null,
  };
  const withSaved = { ...data, appointments: [...appointments, saved] };
  const freeFor = (patientId: string | null) => {
    const view = timeStepView(withSaved, abdomen, TODAY, DEMO_NOW, patientId, [], undefined);
    if (view.kind !== 'times') throw new Error('No times');
    return view;
  };

  it('offers another room no time while the patient is busy', () => {
    expect(freeFor(null).free).toContain('11:00');
    expect(freeFor(koval).free).not.toContain('11:00');
    expect(freeFor(koval).suggestion).toEqual({ kind: 'nearest', slot: { day: TODAY, time: freeFor(koval).free[0] } });
  });

  it('ignores a cancelled visit and the visits of other people', () => {
    expect(freeFor(demoId('pt-moroz')).free).toContain('11:00');
    const cancelled = { ...data, appointments: [...appointments, { ...saved, status: 'cancelled' as const }] };
    const view = timeStepView(cancelled, abdomen, TODAY, DEMO_NOW, koval, [], undefined);
    expect(view).toEqual(freeFor(null));
  });
});

describe('a time picked a while ago', () => {
  const day = '2026-12-15';
  const slot = { day, time: '10:00' };

  it('is not booked once it has passed, and nothing takes its place', () => {
    const suggestion = { kind: 'nearest' as const, slot: { day, time: '11:00' } };
    expect(chosenSlot(slot, suggestion, day, '2026-12-15T09:55:00+02:00')).toEqual(slot);
    expect(chosenSlot(slot, suggestion, day, '2026-12-15T10:01:00+02:00')).toBeNull();
    expect(chosenSlot(undefined, suggestion, day, '2026-12-15T10:01:00+02:00')).toEqual(suggestion.slot);
  });

  it('is not moved to once it is no longer free', () => {
    const view = { kind: 'times' as const, free: ['10:00'], suggestion: null };
    expect(stillFree(view, slot, day)).toEqual(slot);
    expect(stillFree({ ...view, free: ['11:00'] }, slot, day)).toBeNull();
    expect(stillFree(view, slot, '2026-12-16')).toBeNull();
  });
});
