import { SEARCH_MIN_DIGITS, SEARCH_PAST_VISITS } from '@/config';
import type { Appointment, Patient, Room, Service } from '@/data/types';
import { lookup } from '@/data/lookup';
import { endOf, startOf } from '@/data/visit';
import { dayKeyOf, type DayKey } from '@/format/date';
import { normalizeName, onlyDigits } from '@/format/text';

// Search (8.1, 8.3): people by a part of the name or of the number, each with their visits.

export type SearchQuery =
  | { kind: 'none' }
  /** Digits, but too few of them to look for. */
  | { kind: 'short' }
  /** Each word must start a word of the name: "бонд", "бондар окс". */
  | { kind: 'name'; words: readonly string[] }
  /** Digits found anywhere in the number as she would write it ("063…"). */
  | { kind: 'phone'; digits: string };

export type SearchVisit = {
  appointment: Appointment;
  service: Service;
  room: Room;
  day: DayKey;
  /** Over by now: shown grey. */
  past: boolean;
  cancelled: boolean;
};

/** A person found, with all their visits as stored: `visitsOf` turns them into rows, only for the
 * cards on screen. */
export type SearchResult = { patient: Patient; appointments: readonly Appointment[] };

type SearchData = {
  patients: readonly Patient[];
  appointments: readonly Appointment[];
};

type VisitData = {
  services: readonly Service[];
  rooms: readonly Room[];
  now: string;
};

const NAME_ORDER = new Intl.Collator('uk');

/** Reads what she typed: a name if it has a letter, otherwise a number once it has enough digits. */
export const parseQuery = (text: string): SearchQuery => {
  const trimmed = text.trim();
  if (/\p{L}/u.test(trimmed)) {
    return { kind: 'name', words: normalizeName(trimmed).split(' ') };
  }
  const digits = onlyDigits(trimmed);
  // "+380 63…" and "380 63…" are the same number as "063…".
  const national = digits.startsWith('380') ? `0${digits.slice(3)}` : digits;
  if (national.length >= SEARCH_MIN_DIGITS) return { kind: 'phone', digits: national };
  return { kind: digits === '' ? 'none' : 'short' };
};

/** The number as she writes it: "0999110004" for Ukraine, all digits for a foreign one. */
const writtenDigits = (phoneE164: string): string =>
  phoneE164.startsWith('+380') ? `0${phoneE164.slice(4)}` : onlyDigits(phoneE164);

const matches = (patient: Patient, query: Extract<SearchQuery, { kind: 'name' | 'phone' }>): boolean => {
  if (query.kind === 'phone') return writtenDigits(patient.phoneE164).includes(query.digits);
  const nameWords = normalizeName(patient.name).split(/\s+/);
  return query.words.every((word) => nameWords.some((nameWord) => nameWord.startsWith(word)));
};

/** Every visit to come and the latest past ones, the latest first (8.1). */
export const visitsOf = (data: VisitData, appointments: readonly Appointment[]): SearchVisit[] => {
  const nowMs = new Date(data.now).getTime();
  const own = [...appointments].sort((a, b) => startOf(b) - startOf(a));
  const coming = own.filter((item) => endOf(item) > nowMs);
  const past = own.filter((item) => endOf(item) <= nowMs).slice(0, SEARCH_PAST_VISITS);
  return [...coming, ...past].map((appointment) => ({
    appointment,
    service: lookup(data.services, appointment.serviceId, 'service'),
    room: lookup(data.rooms, appointment.roomId, 'room'),
    day: dayKeyOf(appointment.startsAt),
    past: endOf(appointment) <= nowMs,
    cancelled: appointment.status === 'cancelled',
  }));
};

/** People matching the query: those whose surname starts with it first, then by name. */
export const searchPatients = (data: SearchData, query: SearchQuery): SearchResult[] => {
  if (query.kind === 'none' || query.kind === 'short') return [];
  const surnameRank = (patient: Patient): number =>
    query.kind === 'name' && normalizeName(patient.name).startsWith(query.words[0] ?? '') ? 0 : 1;
  // The rank is worked out once per person, not at every comparison of the sort.
  const found = data.patients
    .filter((patient) => matches(patient, query))
    .map((patient) => ({ patient, rank: surnameRank(patient) }))
    .sort((a, b) => a.rank - b.rank || NAME_ORDER.compare(a.patient.name, b.patient.name));
  // The visits of the people found, gathered in one pass over the appointments.
  const visitsByPatient = new Map<string, Appointment[]>(found.map(({ patient }) => [patient.id, []]));
  for (const appointment of data.appointments) {
    visitsByPatient.get(appointment.patientId)?.push(appointment);
  }
  return found.map(({ patient }) => ({ patient, appointments: visitsByPatient.get(patient.id) ?? [] }));
};
