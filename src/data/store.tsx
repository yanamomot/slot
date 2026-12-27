import { randomUUID } from 'expo-crypto';
import type { LocalDb } from './db/local';
import { createContext, useContext, useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { reportError } from '@/features/crashes/reportProblem';
import { dayKeyOf } from '@/format/date';

import { changesFrom, revertOf, type ClinicChange, type ClinicRevert } from './clinicChange';
import { commitChange, type Change } from './commit';
import { countInCloud, readFromCloud, sendToCloud } from './cloud/client';
import type { PullResult } from './cloud/pull';
import { restoreFromCloud, type RestoreProgress } from './cloud/restore';
import { syncOnce, type SyncOptions, type SyncOutcome } from './cloud/sync';
import {
  countQueued,
  EMPTY_DATA,
  loadAll,
  queueEverything,
  queueWrite,
  saveChanges,
  wipeAll,
  type StoredData,
} from './db/repository';
import { applyRetention, cleanupDue, lastCleanup, newestStamp } from './db/retention';
import { useClock } from './clock';
import { demoDataOn } from './demo';
import { createSerial } from './serial';
import { addonMinutes, addonPriceKop } from './addons';
import type { QueuedCount } from './queue';
import type {
  AddonPick,
  Appointment,
  ClinicState,
  Closure,
  DailyBreak,
  Patient,
  ReminderMark,
  Room,
  Service,
  ServiceAddon,
  WorkingHours,
} from './types';
import { canChange, movedVisit, withAddonPicks, withReplaced } from './visit';

const CLOUD = { send: sendToCloud, read: readFromCloud, count: countInCloud };

// One sync at a time, also when a stopped runner's sync is still on its way; a wipe waits for it, so
// nothing the cloud sends lands on the phone after the records left it.
const afterSyncs = createSerial();

// The data the screens read and change. It is loaded from the local database once and kept in memory;
// every change goes to the database first and reaches memory only once it is saved (docs: stack).

/** Who a booking is for: someone already in the records, or a new person. */
export type BookingPatient = { id: string } | { name: string; phoneE164: string };

/** One procedure of a booking: its time and the add-ons ticked for it, kept on the visit as they are now. */
export type BookingItem = { serviceId: string; startsAt: string; addons: readonly AddonPick[] };

/** What "Записано!" shows and "Щось не так? Виправити" takes back. */
export type Booking = { patientId: string; appointmentIds: readonly string[]; newPatient: boolean };

/** A new procedure and time for a visit (row 5). */
/** Where a visit goes: its procedure, time and the add-ons it keeps (none when the procedure changes). */
export type MoveTo = { serviceId: string; startsAt: string; addons: readonly AddonPick[] };

/** The toast after a move or a cancel (5.5, 6.2): its text and how to take the change back. */
export type UndoOffer = {
  /** Changes with every offer, so the toast restarts its time. */
  key: number;
  /** "Бондар перенесено на", "Запис Бондар скасовано". */
  text: string;
  /** A second, bold line: the new day and time of a move. */
  detail: string | null;
  undo: () => void;
};

type DataContextValue = {
  /** The current moment (`useClock`): the phone's clock, or the pinned demo moment in a dev build. */
  now: string;
  rooms: readonly Room[];
  workingHours: readonly WorkingHours[];
  dailyBreaks: readonly DailyBreak[];
  closures: readonly Closure[];
  services: readonly Service[];
  serviceAddons: readonly ServiceAddon[];
  patients: readonly Patient[];
  appointments: readonly Appointment[];
  // Every change below resolves once the database took it: to its result, or to null / false when it
  // was not saved and she closed «Не вдалося зберегти на телефоні» (nothing changed). A screen goes on only after a save.
  /** Saves the visits of one patient (step 3) and marks them "щойно додано" on the day. */
  book: (patient: BookingPatient, items: readonly BookingItem[]) => Promise<Booking | null>;
  /** Takes a booking back before it is corrected ("Щось не так? Виправити"). */
  unbook: (booking: Booking) => Promise<boolean>;
  /** Visits of the last booking, marked "✓ щойно додано" on the day (2.7). */
  justAdded: ReadonlySet<string>;
  setAttended: (appointmentId: string, attended: boolean | null) => Promise<boolean>;
  setReminder: (appointmentId: string, reminder: ReminderMark | null) => Promise<boolean>;
  /** Moves a visit to another time and maybe another procedure; its marks start over. Gives the visit
   * as it was, for "Відмінити". */
  move: (appointmentId: string, to: MoveTo) => Promise<Appointment | null>;
  /** Other add-ons on a visit, its length and price with them; any visit not cancelled, a past one too,
   * because a biopsy is often decided during the procedure. Gives the visit as it was. */
  changeAddons: (appointmentId: string, addons: readonly AddonPick[]) => Promise<Appointment | null>;
  /** Cancels one visit; it stays in the history (status "cancelled"). Gives the visit as it was. */
  cancel: (appointmentId: string) => Promise<Appointment | null>;
  /** A new name or number for a person: every visit of theirs shows it (row 6). */
  updatePatient: (patient: Patient) => Promise<boolean>;
  /** Puts a visit back as it was before a move or a cancel ("Відмінити"). */
  restore: (previous: Appointment) => Promise<boolean>;
  /** The settings and the visits together: what a change of the settings starts from. */
  clinic: ClinicState;
  /** Saves a change of the settings with the visits it moved or cancelled, all at once (rows 9–11).
   * Gives what `revertClinic` needs to take it back, or null when it was not saved. */
  changeClinic: (change: ClinicChange) => Promise<ClinicRevert | null>;
  /** "Відмінити" of a settings change: puts back only the rows that save wrote. */
  revertClinic: (revert: ClinicRevert) => void;
  /** A new id (a UUID made on the phone) for a room, a procedure, hours or a closure. */
  newId: () => string;
  /** The database refused a change: «Не вдалося зберегти на телефоні» is on screen until she picks.
   * The change waits: "Спробувати ще раз" tries it again, "Закрити" gives it up (the screen stays). */
  saveFailed: boolean;
  retrySave: () => void;
  dismissSaveFailed: () => void;
  /** The change "Відмінити" can take back, until the next change or until the toast ends. */
  undoOffer: UndoOffer | null;
  offerUndo: (offer: Omit<UndoOffer, 'key'>) => void;
  dismissUndo: () => void;
  /** Dev only: puts the demo data back with its demo day on the clock's day (the pinned 15 December in
   * the Maestro flows, today on a real clock), so every flow starts from the same day. `empty`: no rooms,
   * procedures or visits at all, the first start (13.1). */
  resetDemo: (empty?: boolean) => Promise<boolean>;
  /** Sends the queue of changes to the cloud and takes the cloud's changes; the screens show them.
   * `full`: reads all of the cloud again. Rejects only on a bug, not on a failed sync. */
  syncWithCloud: (options?: SyncOptions) => Promise<SyncOutcome>;
  /** Whether the phone holds the cloud's records; until then the app shows the restore (13.4, 13.11). */
  restored: boolean;
  /** Brings every record from the cloud to an empty phone. Rejects only on a bug. */
  restoreFromCloud: (onProgress: (progress: RestoreProgress) => void) => Promise<PullResult>;
  /** Grows with every change the database took: the sync starts after it (docs: code, sync). */
  savedCount: number;
  /** The rows waiting for the cloud, and those of them the cloud refused. */
  countQueued: () => Promise<QueuedCount>;
  /** The newest time the server has stamped on a record of this phone (ms), or null before any. */
  newestServerStamp: () => Promise<number | null>;
  refusedChanges: () => Promise<RefusedChange[]>;
  /** Takes the records off the phone after a sign-out, all but those the cloud refused; refuses while
   * changes wait for the cloud. */
  wipeLocal: () => Promise<void>;
};

export type { QueuedCount };

/** A change the cloud refused, as the report to Yana names it: no names or numbers of patients, only
 * where it is and the database's error code (docs: code, the error log). */
export type RefusedChange = { table: string; rowId: string; code: string };

const DataContext = createContext<DataContextValue | null>(null);

type DataProviderProps = { db: LocalDb; initial: StoredData; restored: boolean; children: ReactNode };

export const DataProvider = ({ db, initial, restored: initiallyRestored, children }: DataProviderProps) => {
  // What the screens show: always what the database holds, because a change reaches it only after
  // the database took it (`commit`).
  const { now } = useClock();
  const [data, setData] = useState<StoredData>(initial);
  const current = useRef(initial);
  const [saveFailed, setSaveFailed] = useState(false);
  // The changes waiting for her answer to «Не вдалося зберегти на телефоні»: each resolves to "again".
  const failedWaiting = useRef<((again: boolean) => void)[]>([]);
  const [restored, setRestored] = useState(initiallyRestored);
  const [savedCount, setSavedCount] = useState(0);
  // A change that cannot even be built is a bug: drawn as a throw, so the ErrorBoundary shows it.
  const [bug, setBug] = useState<Error | null>(null);
  if (bug) throw bug;
  const [justAdded, setJustAdded] = useState<ReadonlySet<string>>(new Set());
  const newId = () => randomUUID();
  const [undoOffer, setUndoOffer] = useState<UndoOffer | null>(null);
  // Counts every offer, so a new toast always remounts and its 10 s start again.
  const undoCount = useRef(0);

  /** Waits for her answer to «Не вдалося зберегти на телефоні», outside the write queue, so the sync and
   * the other writes go on while the sheet is open. */
  const askAgain = () =>
    new Promise<boolean>((resolve) => {
      failedWaiting.current.push(resolve);
      setSaveFailed(true);
    });
  const answerFailure = (again: boolean) => {
    const waiting = failedWaiting.current;
    failedWaiting.current = [];
    setSaveFailed(false);
    for (const resolve of waiting) resolve(again);
  };

  /** Saves one change, after the changes before it. Resolves to the new data, or null when it was not
   * saved and she closed «Не вдалося зберегти на телефоні» (nothing else changes). Never rejects. */
  const commit = async (change: Change): Promise<StoredData | null> => {
    setUndoOffer(null);
    try {
      for (;;) {
        const next = await queueWrite(() =>
          commitChange(current.current, change, (before, after) => saveChanges(db, before, after)),
        );
        if (next !== null) {
          current.current = next;
          setData(next);
          setSavedCount((count) => count + 1);
          return next;
        }
        if (!(await askAgain())) return null;
      }
    } catch (error: unknown) {
      setBug(error instanceof Error ? error : new Error('A change of the data failed', { cause: error }));
      return null;
    }
  };

  /** Reads everything again after the cloud's changes were written, so the screens show them. */
  const reload = () =>
    queueWrite(async () => {
      const next = await loadAll(db);
      current.current = next;
      setData(next);
    });

  // The sliding window on the phone (docs: data rules): on start and on a return to the app, at most once
  // a day. A failed cleanup changes nothing and is tried at the next chance; the day goes on without it.
  const cleanUpIfDue = useEffectEvent(async () => {
    if (!cleanupDue(await lastCleanup(db), Date.now())) return;
    const deleted = await applyRetention(db, new Date());
    if (deleted !== null && deleted > 0) await reload();
  });
  useEffect(() => {
    const run = () => {
      cleanUpIfDue().catch((error: unknown) => {
        reportError('Could not clean up the records older than the retention window', error);
      });
    };
    run();
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') run();
    });
    return () => subscription.remove();
  }, []);

  const changeAppointment =
    (appointmentId: string, edit: (appointment: Appointment) => Appointment): Change =>
    (state) => {
      const found = state.appointments.find(({ id }) => id === appointmentId);
      if (!found) throw new Error(`No appointment ${appointmentId}`);
      return { ...state, appointments: withReplaced(state.appointments, edit(found)) };
    };

  /** A visit that may be moved or cancelled; the screens only offer those, so anything else is a bug. */
  const changeable = (state: StoredData, appointmentId: string): Appointment => {
    const found = state.appointments.find(({ id }) => id === appointmentId);
    if (!found) throw new Error(`No appointment ${appointmentId}`);
    if (!canChange(found, now)) throw new Error(`Appointment ${appointmentId} can no longer be changed`);
    return found;
  };

  const serviceOf = (state: StoredData, serviceId: string): Service => {
    const found = state.services.find(({ id }) => id === serviceId);
    if (!found) throw new Error(`No service ${serviceId}`);
    return found;
  };

  const book = async (patient: BookingPatient, items: readonly BookingItem[]): Promise<Booking | null> => {
    const newPatient = !('id' in patient);
    const patientId = 'id' in patient ? patient.id : newId();
    const appointmentIds = items.map(() => newId());
    const saved = await commit((state) => {
      const created = items.map(({ serviceId, startsAt, addons }, index): Appointment => {
        const service = serviceOf(state, serviceId);
        return {
          id: appointmentIds[index] ?? newId(),
          patientId,
          serviceId,
          roomId: service.roomId,
          startsAt,
          durationMin: service.durationMin + addonMinutes(addons),
          priceKop: service.priceKop + addonPriceKop(addons),
          addons,
          status: 'active',
          attended: null,
          reminder: null,
          reminderAt: null,
        };
      });
      return {
        ...state,
        patients: 'id' in patient ? state.patients : [...state.patients, { id: patientId, ...patient }],
        appointments: [...state.appointments, ...created],
      };
    });
    if (!saved) return null;
    setJustAdded(new Set(appointmentIds));
    return { patientId, appointmentIds, newPatient };
  };

  const unbook = async ({ patientId, appointmentIds, newPatient }: Booking): Promise<boolean> => {
    const ids = new Set(appointmentIds);
    const saved = await commit((state) => ({
      ...state,
      appointments: state.appointments.filter(({ id }) => !ids.has(id)),
      patients: newPatient ? state.patients.filter(({ id }) => id !== patientId) : state.patients,
    }));
    if (saved) setJustAdded(new Set());
    return saved !== null;
  };

  /** Runs a change of one visit that "Відмінити" can take back, and gives the visit as it was. */
  const changeVisit = async (
    appointmentId: string,
    edit: (state: StoredData, previous: Appointment) => Appointment,
  ): Promise<Appointment | null> => {
    let previous: Appointment | null = null;
    const saved = await commit((state) => {
      const found = changeable(state, appointmentId);
      previous = found;
      return { ...state, appointments: withReplaced(state.appointments, edit(state, found)) };
    });
    return saved ? previous : null;
  };

  const changeClinic = async (change: ClinicChange): Promise<ClinicRevert | null> => {
    let before: StoredData | null = null;
    const saved = await commit((state) => {
      before = state;
      return { ...change(state), patients: state.patients };
    });
    if (!saved || !before) return null;
    return revertOf(before, saved);
  };

  const value: DataContextValue = {
    now,
    ...data,
    clinic: {
      rooms: data.rooms,
      services: data.services,
      serviceAddons: data.serviceAddons,
      workingHours: data.workingHours,
      dailyBreaks: data.dailyBreaks,
      closures: data.closures,
      appointments: data.appointments,
    },
    book,
    unbook,
    justAdded,
    setAttended: async (appointmentId, attended) =>
      (await commit(changeAppointment(appointmentId, (item) => ({ ...item, attended })))) !== null,
    setReminder: async (appointmentId, reminder) =>
      (await commit(
        changeAppointment(appointmentId, (item) => ({
          ...item,
          reminder,
          reminderAt: reminder === null ? null : now,
        })),
      )) !== null,
    move: (appointmentId, { serviceId, startsAt, addons }) =>
      changeVisit(appointmentId, (state, previous) =>
        movedVisit(previous, serviceOf(state, serviceId), startsAt, addons),
      ),
    changeAddons: async (appointmentId, addons) => {
      let previous: Appointment | null = null;
      const saved = await commit(
        changeAppointment(appointmentId, (found) => {
          if (found.status !== 'active') throw new Error(`Appointment ${appointmentId} is cancelled`);
          previous = found;
          return withAddonPicks(found, addons);
        }),
      );
      return saved ? previous : null;
    },
    cancel: (appointmentId) => changeVisit(appointmentId, (_state, previous) => ({ ...previous, status: 'cancelled' })),
    restore: async (previous) => (await commit(changeAppointment(previous.id, () => previous))) !== null,
    changeClinic,
    revertClinic: ({ base, next }) => {
      void changeClinic(changesFrom(base, next));
    },
    newId,
    updatePatient: async (patient) =>
      (await commit((state) => {
        if (!state.patients.some(({ id }) => id === patient.id)) throw new Error(`No patient ${patient.id}`);
        return { ...state, patients: state.patients.map((item) => (item.id === patient.id ? patient : item)) };
      })) !== null,
    saveFailed,
    retrySave: () => answerFailure(true),
    dismissSaveFailed: () => answerFailure(false),
    undoOffer,
    offerUndo: (offer) => {
      undoCount.current += 1;
      setUndoOffer({
        ...offer,
        key: undoCount.current,
        undo: () => {
          setUndoOffer(null);
          offer.undo();
        },
      });
    },
    dismissUndo: () => setUndoOffer(null),
    resetDemo: async (empty = false) => {
      if (!__DEV__) throw new Error('The demo data is put back only in a dev build');
      const saved = await commit(() => (empty ? EMPTY_DATA : demoDataOn(dayKeyOf(now))));
      if (!saved) return false;
      // An emptied test cloud gets the whole day, not only the rows that differ.
      await queueWrite(() => queueEverything(db));
      setJustAdded(new Set());
      return true;
    },
    syncWithCloud: (options) =>
      afterSyncs(async () => {
        const outcome = await syncOnce(db, CLOUD, options);
        if (outcome.kind === 'done' && outcome.pulled > 0) await reload();
        // Rows queued again are a change to send: the sync that follows every change takes them.
        if (outcome.kind === 'done' && outcome.requeued > 0) setSavedCount((count) => count + 1);
        return outcome;
      }),
    restored,
    restoreFromCloud: async (onProgress) => {
      const result = await restoreFromCloud(db, CLOUD, onProgress);
      if (result.kind !== 'done') return result;
      await reload();
      setRestored(true);
      return result;
    },
    savedCount,
    countQueued: () => queueWrite(() => countQueued(db)),
    newestServerStamp: () => queueWrite(() => newestStamp(db)),
    refusedChanges: () =>
      queueWrite(async () => {
        const rows = await db.getAllAsync<{ table_name: string; row_id: string; rejected: string }>(
          'SELECT table_name, row_id, rejected FROM outbox WHERE rejected IS NOT NULL ORDER BY rowid',
          [],
        );
        // The message may quote the row; only the code before it goes into the report.
        return rows.map(({ table_name: table, row_id: rowId, rejected }) => ({
          table,
          rowId,
          code: rejected.split(':')[0] ?? '',
        }));
      }),
    wipeLocal: () =>
      afterSyncs(() =>
        queueWrite(async () => {
          await wipeAll(db);
          current.current = EMPTY_DATA;
          setData(EMPTY_DATA);
          setRestored(false);
          setJustAdded(new Set());
        }),
      ),
  };

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
};

export const useData = (): DataContextValue => {
  const value = useContext(DataContext);
  if (!value) {
    throw new Error('useData must be used inside <DataProvider>');
  }
  return value;
};
