import { reportError } from '@/features/crashes/reportProblem';

import type { StoredData } from './db/repository';

/** One change of the data: the new data built from the current one. */
export type Change = (current: StoredData) => StoredData;

/** Writes the difference between two states to the database. */
export type Save = (before: StoredData, after: StoredData) => Promise<void>;

/**
 * The one way data changes (docs: stack, decisions of stage 4): the change goes to the database first,
 * and only what the database took reaches the screens. Returns the new data, or null when the database
 * refused it: then nothing changes in memory and the screen shows «Не вдалося зберегти на телефоні». A change that
 * cannot be built at all is a bug in the app and is thrown, not shown as a failed save.
 */
export const commitChange = async (current: StoredData, change: Change, save: Save): Promise<StoredData | null> => {
  const next = change(current);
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
 * («Не вдалося зберегти на телефоні»). Resolves to what was saved, or null once she gives it up.
 */
export const saveUntilTaken = async (
  attempt: () => Promise<Saved | null>,
  askAgain: () => Promise<boolean>,
): Promise<Saved | null> => {
  for (;;) {
    const saved = await attempt();
    if (saved !== null) return saved;
    if (!(await askAgain())) return null;
  }
};
