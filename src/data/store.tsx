import { createContext, useContext, useRef, useState, type ReactNode } from 'react';

import {
  DEMO_NOW,
  appointments as demoAppointments,
  closures,
  dailyBreaks,
  demoActiveCall,
  patients,
  recentCalls,
  rooms,
  services,
  workingHours,
} from './demo';
import type {
  ActiveCall,
  Appointment,
  CallLogEntry,
  ClinicState,
  Closure,
  DailyBreak,
  Patient,
  ReminderMark,
  Room,
  Service,
  WorkingHours,
} from './types';
import { canChange } from './visit';

// In-memory data of the demo: screens read it and change marks through this context until the
// local database and its repositories replace it at stage 4. Nothing here survives a restart.

/** Who a booking is for: someone already in the records, or a new person. */
export type BookingPatient = { id: string } | { name: string; phoneE164: string };

export type BookingItem = { serviceId: string; startsAt: string };

/** What "Записано!" shows and "Щось не так? Виправити" takes back. */
export type Booking = { patientId: string; appointmentIds: readonly string[]; newPatient: boolean };

/** A new procedure and time for a visit (row 5). */
export type MoveTo = { serviceId: string; startsAt: string };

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
  /** The current moment; fixed to the demo day so the screens match the prototype. */
  now: string;
  rooms: readonly Room[];
  workingHours: readonly WorkingHours[];
  dailyBreaks: readonly DailyBreak[];
  closures: readonly Closure[];
  services: readonly Service[];
  patients: readonly Patient[];
  appointments: readonly Appointment[];
  /** The call on the line, null when there is none or caller ID is off. */
  activeCall: ActiveCall | null;
  recentCalls: readonly CallLogEntry[];
  /** Dev only (UI kit): turns the demo call on and off to see step 1 with and without it. */
  setDemoCallOn: (on: boolean) => void;
  /** Saves the visits of one patient (step 3) and marks them "щойно додано" on the day. */
  book: (patient: BookingPatient, items: readonly BookingItem[]) => Booking;
  /** Takes a booking back before it is corrected ("Щось не так? Виправити"). */
  unbook: (booking: Booking) => void;
  /** Visits of the last booking, marked "✓ щойно додано" on the day (2.7). */
  justAdded: ReadonlySet<string>;
  setAttended: (appointmentId: string, attended: boolean | null) => void;
  setReminder: (appointmentId: string, reminder: ReminderMark | null) => void;
  /** Moves a visit to another time and maybe another procedure; its marks start over. */
  move: (appointmentId: string, to: MoveTo) => Appointment;
  /** Cancels one visit; it stays in the history (status "cancelled"). */
  cancel: (appointmentId: string) => Appointment;
  /** A new name or number for a person: every visit of theirs shows it (row 6). */
  updatePatient: (patient: Patient) => void;
  /** Puts a visit back as it was before a move or a cancel ("Відмінити"). */
  restore: (previous: Appointment) => void;
  /** The settings and the visits as one snapshot: what a change of the settings starts from. */
  clinic: ClinicState;
  /** Saves a change of the settings with the visits it moved or cancelled, all at once (rows 9–11);
   * "Відмінити" saves the snapshot taken before it. */
  replaceClinic: (next: ClinicState) => void;
  /** A new id for a room, a procedure or a closure. */
  newId: (prefix: string) => string;
  /** The change "Відмінити" can take back, until the next change or until the toast ends. */
  undoOffer: UndoOffer | null;
  offerUndo: (offer: Omit<UndoOffer, 'key'>) => void;
  dismissUndo: () => void;
};

const DataContext = createContext<DataContextValue | null>(null);

export const DataProvider = ({ children }: { children: ReactNode }) => {
  const [appointments, setAppointments] = useState<readonly Appointment[]>(demoAppointments);
  const [settings, setSettings] = useState<Omit<ClinicState, 'appointments'>>({
    rooms,
    services,
    workingHours,
    dailyBreaks,
    closures,
  });
  const [demoCallOn, setDemoCallOn] = useState(true);
  const [people, setPeople] = useState<readonly Patient[]>(patients);
  const [justAdded, setJustAdded] = useState<ReadonlySet<string>>(new Set());
  // Ids of the demo; the local database (stage 4) gives every new row a UUID made on the phone.
  const serial = useRef(1);
  const newId = (prefix: string) => `${prefix}-new-${serial.current++}`;
  const [undoOffer, setUndoOffer] = useState<UndoOffer | null>(null);
  // Counts every offer, so a new toast always remounts and its 10 s start again.
  const undoCount = useRef(0);

  const find = (appointmentId: string): Appointment => {
    const found = appointments.find(({ id }) => id === appointmentId);
    if (!found) {
      throw new Error(`No appointment ${appointmentId}`);
    }
    return found;
  };
  /** Puts a visit back as it was, for "Відмінити". */
  const restore = (previous: Appointment) =>
    setAppointments((current) => {
      if (!current.some(({ id }) => id === previous.id)) {
        throw new Error(`No appointment ${previous.id} to restore`);
      }
      return current.map((item) => (item.id === previous.id ? previous : item));
    });
  /** A visit that may be moved or cancelled; the screens only offer those, so anything else is a bug. */
  const findChangeable = (appointmentId: string): Appointment => {
    const found = find(appointmentId);
    if (!canChange(found, DEMO_NOW)) {
      throw new Error(`Appointment ${appointmentId} can no longer be changed`);
    }
    return found;
  };

  const book = (patient: BookingPatient, items: readonly BookingItem[]): Booking => {
    setUndoOffer(null);
    const isNew = !('id' in patient);
    const patientId = 'id' in patient ? patient.id : newId('pt');
    const created = items.map(({ serviceId, startsAt }): Appointment => {
      const service = settings.services.find(({ id }) => id === serviceId);
      if (!service) {
        throw new Error(`No service ${serviceId}`);
      }
      return {
        id: newId('apt'),
        patientId,
        serviceId,
        roomId: service.roomId,
        startsAt,
        durationMin: service.durationMin,
        priceKop: service.priceKop,
        status: 'active',
        attended: null,
        reminder: null,
      };
    });
    if (!('id' in patient)) {
      setPeople((current) => [...current, { id: patientId, name: patient.name, phoneE164: patient.phoneE164 }]);
    }
    setAppointments((current) => [...current, ...created]);
    const appointmentIds = created.map(({ id }) => id);
    setJustAdded(new Set(appointmentIds));
    return { patientId, appointmentIds, newPatient: isNew };
  };

  const unbook = ({ patientId, appointmentIds, newPatient }: Booking) => {
    const ids = new Set(appointmentIds);
    setAppointments((current) => current.filter(({ id }) => !ids.has(id)));
    if (newPatient) {
      setPeople((current) => current.filter(({ id }) => id !== patientId));
    }
    setJustAdded(new Set());
  };

  const update = (appointmentId: string, change: Partial<Omit<Appointment, 'id' | 'patientId'>>) => {
    setUndoOffer(null);
    setAppointments((current) => {
      if (!current.some(({ id }) => id === appointmentId)) {
        throw new Error(`No appointment ${appointmentId}`);
      }
      return current.map((item) => (item.id === appointmentId ? { ...item, ...change } : item));
    });
  };

  const move = (appointmentId: string, { serviceId, startsAt }: MoveTo): Appointment => {
    const previous = findChangeable(appointmentId);
    const service = settings.services.find(({ id }) => id === serviceId);
    if (!service) {
      throw new Error(`No service ${serviceId}`);
    }
    // The old confirmation and attendance were about the old time, so they start over.
    update(appointmentId, {
      serviceId,
      roomId: service.roomId,
      startsAt,
      durationMin: service.durationMin,
      priceKop: service.priceKop,
      attended: null,
      reminder: null,
    });
    return previous;
  };

  const cancel = (appointmentId: string): Appointment => {
    const previous = findChangeable(appointmentId);
    update(appointmentId, { status: 'cancelled' });
    return previous;
  };

  const updatePatient = (patient: Patient) => {
    setUndoOffer(null);
    setPeople((current) => {
      if (!current.some(({ id }) => id === patient.id)) {
        throw new Error(`No patient ${patient.id}`);
      }
      return current.map((item) => (item.id === patient.id ? patient : item));
    });
  };

  const value: DataContextValue = {
    now: DEMO_NOW,
    ...settings,
    clinic: { ...settings, appointments },
    patients: people,
    appointments,
    book,
    unbook,
    justAdded,
    activeCall: demoCallOn ? demoActiveCall : null,
    recentCalls,
    setDemoCallOn,
    setAttended: (appointmentId, attended) => update(appointmentId, { attended }),
    setReminder: (appointmentId, reminder) => update(appointmentId, { reminder }),
    move,
    cancel,
    restore,
    replaceClinic: ({ appointments: nextAppointments, ...nextSettings }) => {
      setUndoOffer(null);
      setSettings(nextSettings);
      setAppointments(nextAppointments);
    },
    newId,
    updatePatient,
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
