import type { ClinicState, WorkingHours } from './types';

/** A change of the settings, applied to the data as it is at the moment of the save, not as it was when
 * the screen opened: rows a sync brought in or a cleanup took away meanwhile stay that way. */
export type ClinicChange = (current: ClinicState) => ClinicState;

/** A settings change that may find the records changed since she chose (null): then nothing is saved. */
export type GuardedClinicChange = (current: ClinicState) => ClinicState | null;

/** Equal by value: a screen rebuilds rows it did not change. */
const sameValue = (a: unknown, b: unknown): boolean => {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  const other = new Map<string, unknown>(Object.entries(b));
  const entries = Object.entries(a);
  return (
    entries.length === other.size && entries.every(([key, value]) => other.has(key) && sameValue(value, other.get(key)))
  );
};

/** The rows of one list that differ between `base` and `next`, ready to be put on a later list. A row
 * changed here but gone by then stays gone. `slotOf`: what only one row may hold; the change's row takes
 * it from a row that arrived meanwhile, because the database allows no two. */
const listChange = <Row extends { id: string }>(
  base: readonly Row[],
  next: readonly Row[],
  slotOf?: (row: Row) => string,
) => {
  const old = new Map(base.map((row) => [row.id, row]));
  const kept = new Set(next.map(({ id }) => id));
  const removed = new Set(base.filter(({ id }) => !kept.has(id)).map(({ id }) => id));
  const written = new Map(next.filter((row) => !sameValue(old.get(row.id), row)).map((row) => [row.id, row]));
  const added = [...written.values()].filter(({ id }) => !old.has(id));

  return (current: readonly Row[]): Row[] => {
    const present = new Set(current.map(({ id }) => id));
    const rows = [
      ...current.filter(({ id }) => !removed.has(id)).map((row) => written.get(row.id) ?? row),
      ...added.filter(({ id }) => !present.has(id)),
    ];
    if (!slotOf) return rows;
    const taken = new Set(rows.filter(({ id }) => written.has(id)).map(slotOf));
    return rows.filter((row) => written.has(row.id) || !taken.has(slotOf(row)));
  };
};

/** A room has one set of hours per weekday. */
const weekdayOf = ({ roomId, weekday }: WorkingHours) => `${roomId} ${weekday}`;

/** What `next` changed compared with `base`, the data the screen started from, as a change of whatever
 * the data is later. With the two swapped it takes a saved change back ("Відмінити"). */
export const changesFrom = (base: ClinicState, next: ClinicState): ClinicChange => {
  const rooms = listChange(base.rooms, next.rooms);
  const services = listChange(base.services, next.services);
  const serviceAddons = listChange(base.serviceAddons, next.serviceAddons);
  const workingHours = listChange(base.workingHours, next.workingHours, weekdayOf);
  const dailyBreaks = listChange(base.dailyBreaks, next.dailyBreaks);
  const closures = listChange(base.closures, next.closures);
  const appointments = listChange(base.appointments, next.appointments);
  return (current) => ({
    rooms: rooms(current.rooms),
    services: services(current.services),
    serviceAddons: serviceAddons(current.serviceAddons),
    workingHours: workingHours(current.workingHours),
    dailyBreaks: dailyBreaks(current.dailyBreaks),
    closures: closures(current.closures),
    appointments: appointments(current.appointments),
  });
};

/** What takes a saved change back, as plain rows, so it can be kept across a restart of the app:
 * `changesFrom(base, next)` is the undo. */
export type ClinicRevert = { base: ClinicState; next: ClinicState };

/** The rows of `from` that `to` does not have as they are. */
const rowsOnlyIn = <Row extends { id: string }>(from: readonly Row[], to: readonly Row[]): Row[] => {
  const other = new Map(to.map((row) => [row.id, row]));
  return from.filter((row) => !sameValue(other.get(row.id), row));
};

const onlyIn = (from: ClinicState, to: ClinicState): ClinicState => ({
  rooms: rowsOnlyIn(from.rooms, to.rooms),
  services: rowsOnlyIn(from.services, to.services),
  serviceAddons: rowsOnlyIn(from.serviceAddons, to.serviceAddons),
  workingHours: rowsOnlyIn(from.workingHours, to.workingHours),
  dailyBreaks: rowsOnlyIn(from.dailyBreaks, to.dailyBreaks),
  closures: rowsOnlyIn(from.closures, to.closures),
  appointments: rowsOnlyIn(from.appointments, to.appointments),
});

/** The undo of the change that turned `before` into `after`, holding only the rows it touched. */
export const revertOf = (before: ClinicState, after: ClinicState): ClinicRevert => ({
  base: onlyIn(after, before),
  next: onlyIn(before, after),
});
