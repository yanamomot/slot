import { reportError } from '@/features/crashes/reportProblem';

import type { StoredData } from './db/repository';

/** One change of the data: the new data built from the current one at the moment `now` it is written
 * (a failed save may be tried again minutes after the tap). */
export type Change = (current: StoredData, now: string) => StoredData;

/** A change that may no longer fit the data or the moment (a time that passed, choices made on records a
 * sync has changed since): it gives null then, and nothing is saved. */
export type GuardedChange = (current: StoredData, now: string) => StoredData | null;

/** A change that gave null: it was made on older data. */
export type Outdated = 'outdated';

/** Writes the difference between two states to the database. */
export type Save = (before: StoredData, after: StoredData) => Promise<void>;

/**
 * The one way data changes (docs: stack, decisions of stage 4): the change goes to the database first,
 * and only what the database took reaches the screens. Returns the new data, or null when the database
 * refused it: then nothing changes in memory and the screen shows «Не вдалося зберегти на телефоні».
 * `outdated` when the change no longer fits the data: nothing is written and the screen shows the records
 * as they are now. A change that cannot be built at all is a bug in the app and is thrown, not shown as a
 * failed save.
 */
export const commitChange = async (
  current: StoredData,
  change: GuardedChange,
  save: Save,
  now: string,
): Promise<StoredData | Outdated | null> => {
  const next = change(current, now);
  if (next === null) return 'outdated';
  try {
    await save(current, next);
  } catch (error: unknown) {
    reportError('The local database refused a change; the screens keep the data as it was', error);
    return null;
  }
  return next;
};

/** A saved change: the data before it and the data the database took. */
export type Saved = { before: StoredData; after: StoredData };

/**
 * Tries a change until the database takes it, asking her after every refusal whether to try again
 * («Не вдалося зберегти на телефоні»), with how many times it was refused so far: after a second one the
 * sheet says it failed again, and the report goes to Yana by itself. Resolves to what was saved, or null once she gives it up.
 */
export const saveUntilTaken = async (
  attempt: () => Promise<Saved | Outdated | null>,
  askAgain: (refusals: number) => Promise<boolean>,
): Promise<Saved | null> => {
  for (let refusals = 1; ; refusals += 1) {
    const saved = await attempt();
    // Asking to try again would only build the same outdated change.
    if (saved === 'outdated') return null;
    if (saved !== null) return saved;
    if (!(await askAgain(refusals))) return null;
  }
};
