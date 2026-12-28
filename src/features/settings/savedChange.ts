import Storage from 'expo-sqlite/kv-store';
import { z } from 'zod';

import { ADDON_PICKS } from '@/data/addons';
import type { ClinicRevert } from '@/data/clinicChange';
import { isRoomColor } from '@/data/db/rows';
import { WEEKDAYS, type Appointment } from '@/data/types';
import { reportError } from '@/features/crashes/reportProblem';
import { isDayKey } from '@/format/date';

// A settings change saved together with the moves, until "Готово" on the list of whom to call. It lives
// in the phone's key-value store: Android may close the app while she is on the phone with a patient.

export type SavedChange = {
  /** The moved and cancelled visits as they were before. */
  visits: readonly Appointment[];
  /** The "Відмінити" toast offered after "Готово". */
  offer: { text: string; detail: string | null };
  revert: ClinicRevert;
  /** The list the change was started from, shown again after "Готово". */
  returnTo: '/settings' | '/clinic/services';
  /** The visits of the list whose patient she marked "Подзвонили". */
  called: readonly string[];
};

const KEY = 'saved-change';

const day = z.string().refine(isDayKey);
const weekly = z.strictObject({
  id: z.string(),
  roomId: z.string(),
  weekday: z.literal([...WEEKDAYS]),
  start: z.string(),
  end: z.string(),
});
const appointment = z.strictObject({
  id: z.string(),
  patientId: z.string(),
  serviceId: z.string(),
  roomId: z.string(),
  startsAt: z.string(),
  durationMin: z.number(),
  priceKop: z.number(),
  addons: ADDON_PICKS,
  status: z.enum(['active', 'cancelled']),
  attended: z.boolean().nullable(),
  reminder: z.enum(['confirmed', 'no_answer']).nullable(),
  reminderAt: z.string().nullable(),
});
const closureBase = { id: z.string(), roomId: z.string().nullable() };
const clinic = z.strictObject({
  rooms: z.array(
    z.strictObject({ id: z.string(), name: z.string(), color: z.string().refine(isRoomColor), hidden: z.boolean() }),
  ),
  services: z.array(
    z.strictObject({
      id: z.string(),
      roomId: z.string(),
      name: z.string(),
      durationMin: z.number(),
      priceKop: z.number(),
      hidden: z.boolean(),
    }),
  ),
  serviceAddons: z.array(
    z.strictObject({
      id: z.string(),
      serviceId: z.string(),
      name: z.string(),
      durationMin: z.number().nullable(),
      priceKop: z.number().nullable(),
      hidden: z.boolean(),
    }),
  ),
  workingHours: z.array(weekly),
  dailyBreaks: z.array(weekly),
  closures: z.array(
    z.discriminatedUnion('kind', [
      z.strictObject({ ...closureBase, kind: z.literal('days'), from: day, to: day }),
      z.strictObject({ ...closureBase, kind: z.literal('time'), day, start: z.string(), end: z.string() }),
    ]),
  ),
  appointments: z.array(appointment),
});

const SAVED = z.strictObject({
  visits: z.array(appointment),
  offer: z.strictObject({ text: z.string(), detail: z.string().nullable() }),
  revert: z.strictObject({ base: clinic, next: clinic }),
  returnTo: z.enum(['/settings', '/clinic/services']),
  // A list kept by the version before the marks has none.
  called: z.array(z.string()).default([]),
}) satisfies z.ZodType<SavedChange>;

/** The list with a visit marked as called, or with the mark taken back. */
export const toggleCalled = (saved: SavedChange, visitId: string): SavedChange => ({
  ...saved,
  called: saved.called.includes(visitId) ? saved.called.filter((id) => id !== visitId) : [...saved.called, visitId],
});

/** The list not yet closed with "Готово", or null. One that cannot be read is reported and left out: the
 * changes themselves are saved in the records either way. */
export const readSavedChange = (): SavedChange | null => {
  try {
    const text = Storage.getItemSync(KEY);
    return text === null ? null : SAVED.parse(JSON.parse(text));
  } catch (error: unknown) {
    reportError('Could not read the kept list of whom to call', error);
    return null;
  }
};

/** Keeps the list, or with null forgets it. */
export const writeSavedChange = (saved: SavedChange | null): void => {
  try {
    if (saved === null) Storage.removeItemSync(KEY);
    else Storage.setItemSync(KEY, JSON.stringify(saved));
  } catch (error: unknown) {
    reportError('Could not keep the list of whom to call', error);
  }
};
