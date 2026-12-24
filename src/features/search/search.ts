import { SEARCH_MIN_DIGITS, SEARCH_PAST_VISITS } from '@/config';
import type { Appointment, Patient, Room, Service } from '@/data/types';
import { endOf } from '@/features/booking/person';
import { dayKeyOf, type DayKey } from '@/format/date';

// Search (8.1, 8.3): people by a part of the name or of the number, each with their visits.

export type SearchQuery =
  | { kind: 'none' }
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

export type SearchResult = { patient: Patient; visits: readonly SearchVisit[] };

type SearchData = {
  patients: readonly Patient[];
  appointments: readonly Appointment[];
  services: readonly Service[];
  rooms: readonly Room[];
  now: string;
};

const APOSTROPHES = /[’ʼ'`]/g;
const normalize = (text: string): string => text.toLocaleLowerCase('uk').replace(APOSTROPHES, '’');
const onlyDigits = (text: string): string => text.replace(/\D/g, '');

/** Reads what she typed: a name if it has a letter, otherwise a number once it has enough digits. */
export const parseQuery = (text: string): SearchQuery => {
  const trimmed = text.trim();
  if (/\p{L}/u.test(trimmed)) {
    return { kind: 'name', words: normalize(trimmed).split(/\s+/) };
  }
  const digits = onlyDigits(trimmed);
  // "+380 63…" and "380 63…" are the same number as "063…".
  const national = digits.startsWith('380') ? `0${digits.slice(3)}` : digits;
  return national.length >= SEARCH_MIN_DIGITS ? { kind: 'phone', digits: national } : { kind: 'none' };
};

/** The number as she writes it: "0999110004" for Ukraine, all digits for a foreign one. */
const writtenDigits = (phoneE164: string): string =>
  phoneE164.startsWith('+380') ? `0${phoneE164.slice(4)}` : onlyDigits(phoneE164);

const matches = (patient: Patient, query: Exclude<SearchQuery, { kind: 'none' }>): boolean => {
  if (query.kind === 'phone') return writtenDigits(patient.phoneE164).includes(query.digits);
  const nameWords = normalize(patient.name).split(/\s+/);
  return query.words.every((word) => nameWords.some((nameWord) => nameWord.startsWith(word)));
};

const lookup = <T extends { id: string }>(items: readonly T[], id: string, what: string): T => {
  const item = items.find((candidate) => candidate.id === id);
  if (!item) {
    throw new Error(`No ${what} ${id}`);
  }
  return item;
};

/** Every visit to come and the latest past ones, the latest first (8.1). */
const visitsOf = (data: SearchData, patientId: string): SearchVisit[] => {
  const nowMs = new Date(data.now).getTime();
  const own = data.appointments
    .filter((item) => item.patientId === patientId)
    .sort((a, b) => new Date(b.startsAt).getTime() - new Date(a.startsAt).getTime());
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
  if (query.kind === 'none') return [];
  const bySurname = (patient: Patient): number =>
    query.kind === 'name' && normalize(patient.name).startsWith(query.words[0] ?? '') ? 0 : 1;
  return data.patients
    .filter((patient) => matches(patient, query))
    .sort((a, b) => bySurname(a) - bySurname(b) || a.name.localeCompare(b.name, 'uk'))
    .map((patient) => ({ patient, visits: visitsOf(data, patient.id) }));
};
