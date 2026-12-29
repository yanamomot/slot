import { randomUUID } from 'expo-crypto';
import type { LocalDb } from './db/local';
import { useIsFocused } from 'expo-router';
import { createContext, useContext, useRef, useState, type ReactNode } from 'react';

import { reportProblem } from '@/features/crashes/reportProblem';
import { dayKeyOf, type DayKey } from '@/format/date';

import {
  addonsChanged,
  attendedSet,
  booked,
  cancelled,
  clinicChanged,
  moved,
  newBooking,
  patientUpdated,
  reminderSet,
  unbooked,
  visitIn,
  visitRestored,
  type Booking,
  type BookingItem,
  type BookingPatient,
  type MoveTo,
  type StillFree,
} from './changes';
import { changesFrom, revertOf, type ClinicRevert, type GuardedClinicChange } from './clinicChange';
import { commitChange, saveUntilTaken, type GuardedChange, type Outdated, type Saved } from './commit';
import { countInCloud, readFromCloud, sendToCloud } from './cloud/client';
import type { PullResult } from './cloud/pull';
import { restoreFromCloud, type RestoreProgress } from './cloud/restore';
import { ScreenHoldContext } from './screenHold';
import { syncOnce, type SyncOptions, type SyncOutcome } from './cloud/sync';
import {
  countQueued,
  EMPTY_DATA,
  loadAll,
  queueEverything,
  queueWrite,
  refusedChanges,
  saveChanges,
  wipeAll,
  type RefusedChange,
  type StoredData,
} from './db/repository';
import { newestStamp } from './db/retention';
import { useRetention } from './db/useRetention';
import { useClock } from './clock';
import { createSerial } from './serial';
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
import { useUndo } from './undo';

const CLOUD = { send: sendToCloud, read: readFromCloud, count: countInCloud };

// One sync at a time, also when a stopped runner's sync is still on its way; a wipe waits for it, so
// nothing the cloud sends lands on the phone after the records left it.
const afterSyncs = createSerial();

// The data the screens read and change. It is loaded from the local database once and kept in memory;
// every change goes to the database first and reaches memory only once it is saved (docs: stack). The
// changes themselves are in `changes.ts`, the "Відмінити" offer in `undo.tsx`.

export type { Booking, QueuedCount, RefusedChange };

export type DataContextValue = {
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
  /** Saves the visits of one patient (step 3) and marks them "щойно додано" on the day. `replacing`: the
   * booking this one corrects ("Щось не так? Виправити"), taken off in the same write. */
  book: (
    patient: BookingPatient,
    items: readonly BookingItem[],
    replacing: Booking | null,
    stillFree: StillFree,
  ) => Promise<Booking | null>;
  /** Takes a booking back before it is corrected ("Щось не так? Виправити"). */
  unbook: (booking: Booking) => Promise<boolean>;
  /** Visits of the last booking, marked "✓ щойно додано" on the day (2.7). */
  justAdded: ReadonlySet<string>;
  /** The visits of the last booking or move: the day drops a room filter that would hide them. */
  justPlaced: ReadonlySet<string>;
  setAttended: (appointmentId: string, attended: boolean | null) => Promise<boolean>;
  setReminder: (appointmentId: string, reminder: ReminderMark | null) => Promise<boolean>;
  /** Moves a visit to another time and maybe another procedure; its marks start over. Gives the visit
   * as it was, for "Відмінити". */
  move: (appointmentId: string, to: MoveTo, stillFree: StillFree) => Promise<Appointment | null>;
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
  changeClinic: (change: GuardedClinicChange) => Promise<ClinicRevert | null>;
  /** "Відмінити" of a settings change: puts back only the rows that save wrote. */
  revertClinic: (revert: ClinicRevert) => void;
  /** A new id (a UUID made on the phone) for a room, a procedure, hours or a closure. */
  newId: () => string;
  /** The database refused a change: «Не вдалося зберегти на телефоні» is on screen until she picks.
   * The change waits: "Спробувати ще раз" tries it again, "Закрити" gives it up (the screen stays). */
  saveFailed: boolean;
  /** The change was refused again after "Спробувати ще раз": the sheet says so («Знову не вдалося
   * зберегти»), and the report goes to Yana by itself. */
  saveFailedAgain: boolean;
  retrySave: () => void;
  dismissSaveFailed: () => void;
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

/** What a change does, named in the report of one dropped as outdated. */
type ChangeKind =
  | 'book'
  | 'unbook'
  | 'attended'
  | 'reminder'
  | 'move'
  | 'addons'
  | 'cancel'
  | 'restore'
  | 'clinic'
  | 'patient'
  | 'demo';

const DataContext = createContext<DataContextValue | null>(null);

/** The demo data moved to a day. Imported inside `if (__DEV__)`, which a release build removes before it
 * bundles, so the demo data stays out of the release bundle. */
const demoDayOn = async (day: DayKey): Promise<StoredData> => {
  if (__DEV__) return (await import('./demo')).demoDataOn(day);
  throw new Error('The demo data is put back only in a dev build');
};

type DataProviderProps = { db: LocalDb; initial: StoredData; restored: boolean; children: ReactNode };

export const DataProvider = ({ db, initial, restored: initiallyRestored, children }: DataProviderProps) => {
  // What the screens show: always what the database holds, because a change reaches it only after
  // the database took it (`commit`).
  const { now, readNow } = useClock();
  const { dismissUndo } = useUndo();
  const [data, setData] = useState<StoredData>(initial);
  const current = useRef(initial);
  const [saveFailed, setSaveFailed] = useState(false);
  const [saveFailedAgain, setSaveFailedAgain] = useState(false);
  // The changes waiting for her answer to «Не вдалося зберегти на телефоні»: each resolves to "again".
  const failedWaiting = useRef<((again: boolean) => void)[]>([]);
  const [restored, setRestored] = useState(initiallyRestored);
  const [savedCount, setSavedCount] = useState(0);
  // A change that cannot even be built is a bug: drawn as a throw, so the ErrorBoundary shows it.
  const [bug, setBug] = useState<Error | null>(null);
  if (bug) throw bug;
  const [justAdded, setJustAdded] = useState<ReadonlySet<string>>(new Set());
  const [justPlaced, setJustPlaced] = useState<ReadonlySet<string>>(new Set());
  const newId = () => randomUUID();

  /** Waits for her answer to «Не вдалося зберегти на телефоні», outside the write queue, so the sync and
   * the other writes go on while the sheet is open. */
  const askAgain = (refusals: number) =>
    new Promise<boolean>((resolve) => {
      failedWaiting.current.push(resolve);
      setSaveFailed(true);
      setSaveFailedAgain(refusals > 1);
    });
  const answerFailure = (again: boolean) => {
    const waiting = failedWaiting.current;
    failedWaiting.current = [];
    setSaveFailed(false);
    for (const resolve of waiting) resolve(again);
  };

  /** Saves one change, after the changes before it. Resolves to the data before and after it, or null
   * when it was not saved and she closed «Не вдалося зберегти на телефоні» (nothing else changes).
   * Never rejects. */
  const commit = (kind: ChangeKind, change: GuardedChange): Promise<Saved | null> => {
    dismissUndo();
    const attempt = async (): Promise<Saved | Outdated | null> => {
      const saved = await queueWrite(async () => {
        const before = current.current;
        const after = await commitChange(before, change, (from, to) => saveChanges(db, from, to), readNow());
        // Nothing on screen may say so: without this "I tapped and nothing happened" leaves no trace.
        if (after === 'outdated') reportProblem('A change was dropped as outdated', kind);
        if (after === null || after === 'outdated') return after;
        // Inside the queue: the next write starts from this one whatever the timing of the promises.
        current.current = after;
        return { before, after };
      });
      if (saved !== null && saved !== 'outdated') {
        setData(saved.after);
        setSavedCount((count) => count + 1);
      }
      return saved;
    };
    return saveUntilTaken(attempt, askAgain).catch((error: unknown) => {
      setBug(error instanceof Error ? error : new Error('A change of the data failed', { cause: error }));
      return null;
    });
  };

  /** Reads everything again after the cloud's changes were written, so the screens show them. */
  const reload = () =>
    queueWrite(async () => {
      const next = await loadAll(db);
      current.current = next;
      setData(next);
    });

  useRetention(db, reload);

  /** Runs a change of one visit that "Відмінити" can take back, and gives the visit as it was. */
  const changeVisit = async (
    kind: ChangeKind,
    appointmentId: string,
    change: GuardedChange,
  ): Promise<Appointment | null> => {
    const saved = await commit(kind, change);
    return saved && visitIn(saved.before, appointmentId);
  };

  const changeClinic = async (change: GuardedClinicChange): Promise<ClinicRevert | null> => {
    const saved = await commit('clinic', clinicChanged(change));
    return saved && revertOf(saved.before, saved.after);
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
    book: async (patient, items, replacing, stillFree) => {
      const booking = newBooking(patient, items.length, newId, replacing);
      if (!(await commit('book', booked(patient, items, booking, replacing, stillFree)))) return null;
      setJustAdded(new Set(booking.appointmentIds));
      setJustPlaced(new Set(booking.appointmentIds));
      return booking;
    },
    unbook: async (booking) => {
      const saved = await commit('unbook', unbooked(booking));
      if (saved) setJustAdded(new Set());
      return saved !== null;
    },
    justAdded,
    justPlaced,
    setAttended: async (appointmentId, attended) =>
      (await commit('attended', attendedSet(appointmentId, attended))) !== null,
    setReminder: async (appointmentId, reminder) =>
      (await commit('reminder', reminderSet(appointmentId, reminder))) !== null,
    move: async (appointmentId, to, stillFree) => {
      const previous = await changeVisit('move', appointmentId, moved(appointmentId, to, stillFree));
      if (previous) setJustPlaced(new Set([appointmentId]));
      return previous;
    },
    changeAddons: (appointmentId, addons) => changeVisit('addons', appointmentId, addonsChanged(appointmentId, addons)),
    cancel: (appointmentId) => changeVisit('cancel', appointmentId, cancelled(appointmentId)),
    restore: async (previous) => (await commit('restore', visitRestored(previous))) !== null,
    changeClinic,
    revertClinic: ({ base, next }) => {
      void changeClinic(changesFrom(base, next));
    },
    newId,
    updatePatient: async (patient) => (await commit('patient', patientUpdated(patient))) !== null,
    saveFailed,
    saveFailedAgain,
    retrySave: () => answerFailure(true),
    dismissSaveFailed: () => answerFailure(false),
    resetDemo: async (empty = false) => {
      if (!__DEV__) throw new Error('The demo data is put back only in a dev build');
      const day = empty ? EMPTY_DATA : await demoDayOn(dayKeyOf(now));
      const saved = await commit('demo', () => day);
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
    refusedChanges: () => queueWrite(() => refusedChanges(db)),
    wipeLocal: () => {
      // An offer of the session that ends must not come back over the next one's records.
      dismissUndo();
      return afterSyncs(() =>
        queueWrite(async () => {
          await wipeAll(db, () => {
            current.current = EMPTY_DATA;
            setData(EMPTY_DATA);
            setRestored(false);
            setJustAdded(new Set());
          });
        }),
      );
    },
  };

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
};

const useLiveData = (): DataContextValue => {
  const value = useContext(DataContext);
  if (!value) {
    throw new Error('useData must be used inside <DataProvider>');
  }
  return value;
};

/** Around every screen (`ScreenStack`). A save that closes its screen writes the records before the next
 * screen covers this one, and the screen would draw them for a moment: a just-booked visit as a repeat of
 * itself, a just-moved one as a taken time. So from the tap until the screen is shown again it keeps the
 * data it showed then (`useSingleFlight('leave')`). Screens outside any (the root layout) see live data. */
export const ScreenDataProvider = ({ children }: { children: ReactNode }) => {
  const live = useLiveData();
  const [held, setHeld] = useState<DataContextValue | null>(null);
  // Shown again (she came back to it): it draws live data again.
  const focused = useIsFocused();
  const [wasFocused, setWasFocused] = useState(focused);
  if (focused !== wasFocused) {
    setWasFocused(focused);
    if (focused) setHeld(null);
  }
  return (
    <ScreenHoldContext.Provider value={{ held, hold: () => setHeld(live), release: () => setHeld(null) }}>
      {children}
    </ScreenHoldContext.Provider>
  );
};

/** The data a screen draws: the live data, or what it held while it leaves after a save. */
export const useData = (): DataContextValue => {
  const live = useLiveData();
  return useContext(ScreenHoldContext)?.held ?? live;
};
