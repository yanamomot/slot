import { createContext, useContext, useState, type ReactNode } from 'react';

import { useData, type Booking } from '@/data/store';
import { useCalls } from '@/features/calls/CallsProvider';
import type { Patient } from '@/data/types';
import type { DayKey } from '@/format/date';
import { formatPhone, typePhone } from '@/format/phone';

import { againTicks } from './again';
import { followPatient, nameAfterTyping, patientsOnPhone, type TypedName } from './person';
import type { TimePick } from './pick';

// The booking being filled in across its steps, like the state of a multi-page form held above its
// routes: it lives in the layout of /book/[day] and is gone when the flow is left.

/** Where the number on step 1 came from: it decides the banner over the form. */
export type NumberSource =
  | { kind: 'line' }
  | { kind: 'log'; callId: string }
  /** A person found by search (8.2). */
  | { kind: 'search' }
  /** "Записати знову" on a visit the person did not come to (7.2), or on a cancelled one. */
  | { kind: 'again'; appointmentId: string }
  /** Picked in the phone's contacts (step 1, «Контакти»). */
  | { kind: 'contact' }
  | { kind: 'typed' };

/** How a booking opened from elsewhere starts: a person found by search (8.2), what was typed when no
 * one was found (8.3) as the name or the number, or a visit missed, booked again (7.2). */
export type BookingStart =
  | { kind: 'found'; patientId: string }
  | { kind: 'new'; name: string; phoneText: string }
  | { kind: 'again'; appointmentId: string };

export type BookingDraft = TypedName & {
  /** The day picked in the calendar: the booking opens on it. */
  day: DayKey;
  /** The number as shown in its field ("099 000 00 13"), checked with checkPhone. */
  phoneText: string;
  source: NumberSource;
  /** Procedures picked on step 2, in the order of the clinic's list. */
  serviceIds: readonly string[];
  /** The time picked on step 3 for each procedure, by service id. */
  picks: Readonly<Record<string, TimePick>>;
  /** The add-ons ticked for each procedure, by service id. */
  addonIds: Readonly<Record<string, readonly string[]>>;
  /** The day whose free time step 3 shows; the calendar (4.1) changes it. */
  browseDay: DayKey;
  /** What was saved, shown on "Записано!". */
  booking: Booking | null;
  /** The saved booking being corrected ("Щось не так? Виправити"): it stays until the new one is saved. */
  correcting: Booking | null;
  /** "Записати ще когось": the same number for another person, so step 1 asks who it is. */
  anotherPerson: boolean;
  /** She typed or chose a name, or typed a number, on step 1: leaving the booking asks first. */
  typed: boolean;
};

type BookingDraftValue = {
  draft: BookingDraft;
  setName: (name: string) => void;
  /** A number typed by hand: the banner goes away. */
  typePhone: (phoneText: string) => void;
  /** A number from a call or the call log: the name of whoever is on it fills the name field. */
  takeNumber: (phoneE164: string, source: NumberSource, contactName: string | null) => void;
  /** "Інша людина" on a number with one known person: a relative, asked about as on 3.3. */
  otherPerson: () => void;
  toggleService: (serviceId: string) => void;
  toggleAddon: (serviceId: string, addonId: string) => void;
  pick: (serviceId: string, slot: TimePick) => void;
  browse: (day: DayKey) => void;
  saved: (booking: Booking) => void;
  /** "Щось не так? Виправити": back to the steps, to replace the booking just saved. */
  correct: () => void;
  /** "Записати ще когось": a new booking on the same day and number, with the name left empty. */
  bookAnother: () => void;
};

const BookingDraftContext = createContext<BookingDraftValue | null>(null);

/** The name step 1 starts with for a number: the patient on it, or the first of several, or the contact. */
const nameForNumber = (patients: readonly Patient[], phoneE164: string, contactName: string | null): string =>
  patientsOnPhone(patients, phoneE164)[0]?.name ?? contactName ?? '';

type BookingDraftProviderProps = { day: DayKey; start: BookingStart | null; children: ReactNode };

export const BookingDraftProvider = ({ day, start, children }: BookingDraftProviderProps) => {
  const { appointments, patients, rooms, services, serviceAddons } = useData();
  const { activeCall } = useCalls();
  const patientOf = (patientId: string): Patient => {
    const patient = patients.find(({ id }) => id === patientId);
    if (!patient) {
      throw new Error(`No patient ${patientId} to book`);
    }
    return patient;
  };
  const missed = start?.kind === 'again' ? appointments.find(({ id }) => id === start.appointmentId) : undefined;
  if (start?.kind === 'again' && !missed) {
    throw new Error(`No visit ${start.appointmentId} to book again`);
  }
  // Who step 1 starts with: what search handed over, else the call on the line, else nobody.
  const person = (): Pick<BookingDraft, 'name' | 'phoneText' | 'source'> => {
    if (start?.kind === 'found') {
      const patient = patientOf(start.patientId);
      return { name: patient.name, phoneText: formatPhone(patient.phoneE164), source: { kind: 'search' } };
    }
    if (missed) {
      const patient = patientOf(missed.patientId);
      return {
        name: patient.name,
        phoneText: formatPhone(patient.phoneE164),
        source: { kind: 'again', appointmentId: missed.id },
      };
    }
    if (start?.kind === 'new') {
      return { name: start.name, phoneText: typePhone(start.phoneText), source: { kind: 'typed' } };
    }
    return activeCall
      ? {
          name: nameForNumber(patients, activeCall.phoneE164, null),
          phoneText: formatPhone(activeCall.phoneE164),
          source: { kind: 'line' },
        }
      : { name: '', phoneText: '', source: { kind: 'typed' } };
  };
  const ticks = againTicks(missed, { rooms, services, serviceAddons });
  const fresh = (): BookingDraft => ({
    day,
    serviceIds: ticks.serviceIds,
    picks: {},
    addonIds: ticks.addonIds,
    browseDay: day,
    booking: null,
    correcting: null,
    anotherPerson: false,
    nameFromNumber: false,
    typed: false,
    ...person(),
  });
  const [draft, setDraft] = useState<BookingDraft>(fresh);
  // The person in the fields may be renamed from their visit card, open over step 1.
  const [seenPatients, setSeenPatients] = useState(patients);
  if (patients !== seenPatients) {
    setSeenPatients(patients);
    const followed = followPatient(draft, seenPatients, patients);
    if (followed) {
      // A banner about a call speaks of the old number.
      const source: NumberSource = followed.phoneText === draft.phoneText ? draft.source : { kind: 'typed' };
      setDraft({ ...draft, ...followed, source });
    }
  }
  // A call that starts while step 1 is still empty fills it, as one already on the line does.
  const callStart = activeCall?.startedAt ?? null;
  const [seenCall, setSeenCall] = useState(callStart);
  if (callStart !== seenCall) {
    setSeenCall(callStart);
    if (activeCall && draft.name === '' && draft.phoneText === '') {
      setDraft({
        ...draft,
        name: nameForNumber(patients, activeCall.phoneE164, null),
        phoneText: formatPhone(activeCall.phoneE164),
        source: { kind: 'line' },
      });
    }
  }

  const value: BookingDraftValue = {
    draft,
    setName: (name) => setDraft((current) => ({ ...current, name, nameFromNumber: false, typed: true })),
    typePhone: (phoneText) =>
      setDraft((current) => ({
        ...current,
        ...nameAfterTyping(patients, current, phoneText),
        phoneText,
        source: { kind: 'typed' },
        typed: true,
      })),
    takeNumber: (phoneE164, source, contactName) =>
      setDraft((current) => ({
        ...current,
        phoneText: formatPhone(phoneE164),
        name: nameForNumber(patients, phoneE164, contactName),
        nameFromNumber: false,
        source,
      })),
    otherPerson: () => setDraft((current) => ({ ...current, name: '', anotherPerson: true })),
    toggleService: (serviceId) =>
      setDraft((current) => {
        const picked = new Set(current.serviceIds);
        if (picked.has(serviceId)) picked.delete(serviceId);
        else picked.add(serviceId);
        const serviceIds = services.filter(({ id }) => picked.has(id)).map(({ id }) => id);
        const picks = Object.fromEntries(Object.entries(current.picks).filter(([id]) => picked.has(id)));
        // An unpicked procedure takes its ticks with it.
        const addonIds = Object.fromEntries(Object.entries(current.addonIds).filter(([id]) => picked.has(id)));
        return { ...current, serviceIds, picks, addonIds };
      }),
    // Other ticks change the length, so the time picked for this procedure and those after it goes.
    toggleAddon: (serviceId, addonId) =>
      setDraft((current) => {
        const ticked = current.addonIds[serviceId] ?? [];
        const next = ticked.includes(addonId) ? ticked.filter((id) => id !== addonId) : [...ticked, addonId];
        const from = new Set(current.serviceIds.slice(current.serviceIds.indexOf(serviceId)));
        const picks = Object.fromEntries(Object.entries(current.picks).filter(([id]) => !from.has(id)));
        return { ...current, addonIds: { ...current.addonIds, [serviceId]: next }, picks };
      }),
    // A new time for one procedure drops the times of the ones after it: they were offered from it.
    pick: (serviceId, slot) =>
      setDraft((current) => {
        const later = new Set(current.serviceIds.slice(current.serviceIds.indexOf(serviceId) + 1));
        const kept = Object.fromEntries(Object.entries(current.picks).filter(([id]) => !later.has(id)));
        return { ...current, picks: { ...kept, [serviceId]: slot } };
      }),
    browse: (browseDay) => setDraft((current) => ({ ...current, browseDay })),
    saved: (booking) => setDraft((current) => ({ ...current, booking, correcting: null })),
    correct: () => setDraft((current) => ({ ...current, booking: null, correcting: current.booking })),
    bookAnother: () =>
      setDraft((current) => ({
        ...fresh(),
        phoneText: current.phoneText,
        // The missed visit and its procedure were the first person's, not this one's.
        source: current.source.kind === 'again' ? { kind: 'typed' } : current.source,
        serviceIds: [],
        addonIds: {},
        name: '',
        anotherPerson: true,
      })),
  };

  return <BookingDraftContext.Provider value={value}>{children}</BookingDraftContext.Provider>;
};

export const useBookingDraft = (): BookingDraftValue => {
  const value = useContext(BookingDraftContext);
  if (!value) {
    throw new Error('useBookingDraft must be used inside <BookingDraftProvider>');
  }
  return value;
};
