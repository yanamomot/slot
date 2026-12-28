import type { Appointment, Patient, Room, Service } from '@/data/types';
import { lookup } from '@/data/lookup';
import { isOver, startOf } from '@/data/visit';
import { dayKeyOf, type DayKey } from '@/format/date';
import { checkPhone, formatPhone } from '@/format/phone';
import { normalizeName } from '@/format/text';

// "Записи цієї людини" under step 1 (2.2, 3.2): first every visit to come, then the past ones.

export type PersonRecordLabel = 'Сьогодні' | 'Наступний' | 'Прийшов' | 'Не прийшов';

export type PersonRecord = {
  appointment: Appointment;
  service: Service;
  room: Room;
  day: DayKey;
  /** Over: shown grey. */
  past: boolean;
  label: PersonRecordLabel | null;
};

type PersonData = {
  appointments: readonly Appointment[];
  services: readonly Service[];
  rooms: readonly Room[];
};

/** How many visits the person did not come to (the warning on step 1, 7.2). */
export const noShowCount = (appointments: readonly Appointment[], patientId: string): number =>
  appointments.filter(
    // A cancelled visit is not in the list under the warning, so it does not count either.
    ({ patientId: id, status, attended }) => id === patientId && status === 'active' && attended === false,
  ).length;

export const patientsOnPhone = (patients: readonly Patient[], phoneE164: string): Patient[] =>
  patients.filter((patient) => patient.phoneE164 === phoneE164);

/** How many patients each number has, for a list that asks about many numbers. */
export const peopleByPhone = (patients: readonly Patient[]): ReadonlyMap<string, number> => {
  const counts = new Map<string, number>();
  for (const { phoneE164 } of patients) counts.set(phoneE164, (counts.get(phoneE164) ?? 0) + 1);
  return counts;
};

/** Another patient with the same name and number: saving these data would make two records of one person,
 * with their visits split between them. */
export const twinOf = (patients: readonly Patient[], edited: Patient): Patient | undefined => {
  const name = normalizeName(edited.name);
  return patientsOnPhone(patients, edited.phoneE164).find(
    (patient) => patient.id !== edited.id && normalizeName(patient.name) === name,
  );
};

/** The only person on the number; nobody when several share it, so none is booked without her choosing. */
const soleOnPhone = (patients: readonly Patient[], phoneE164: string): Patient | undefined => {
  const [first, second] = patientsOnPhone(patients, phoneE164);
  return second ? undefined : first;
};

/** The name step 1 starts with for a number: the one patient on it, else the contact's when the records
 * do not have the number. Empty for a family number: she says who it is. */
export const nameForNumber = (patients: readonly Patient[], phoneE164: string, contactName: string | null): string =>
  patientsOnPhone(patients, phoneE164).length > 0
    ? (soleOnPhone(patients, phoneE164)?.name ?? '')
    : (contactName ?? '');

/** Whether «Інша людина» is the marked answer to «Кого записуємо?»: she chose it, or typed a name nobody
 * on the number has. Until then nothing is marked. */
export const otherPersonChosen = (
  known: boolean,
  { name, otherChosen }: { name: string; otherChosen: boolean },
): boolean => !known && (otherChosen || name.trim() !== '');

/** Who step 1 has in its fields: the name and the number as shown there. */
export type TypedPerson = { name: string; phoneText: string };

/** The patient already in the records that these fields are for: the person on the number with the name. */
export const knownPatient = (person: TypedPerson, patients: readonly Patient[]): Patient | undefined => {
  const phone = checkPhone(person.phoneText);
  if (!phone.ok) return undefined;
  const typed = normalizeName(person.name);
  return patientsOnPhone(patients, phone.e164).find(({ name }) => normalizeName(name) === typed);
};

/** The fields after the records changed: a new name or number of the person they are for (given on a
 * visit card opened from step 1) goes into them, or saving the booking would add the person a second
 * time. Null when there is nothing to follow. */
export const followPatient = (
  person: TypedPerson,
  before: readonly Patient[],
  after: readonly Patient[],
): TypedPerson | null => {
  const known = knownPatient(person, before);
  const now = known && after.find(({ id }) => id === known.id);
  if (!now || (now.name === known.name && now.phoneE164 === known.phoneE164)) return null;
  return { name: now.name, phoneText: formatPhone(now.phoneE164) };
};

/** The name field of step 1 while a number is typed. */
export type TypedName = {
  name: string;
  /** The name was filled in from the typed number, so another number replaces it. */
  nameFromNumber: boolean;
};

/**
 * Fills the name once a typed number is complete and one person in the records has it (row 3). A name she
 * typed or chose stays, and after "Записати ще когось" the name is left for her to say who it is.
 */
export const nameAfterTyping = (
  patients: readonly Patient[],
  current: TypedName & { anotherPerson: boolean },
  phoneText: string,
): TypedName => {
  const { name, nameFromNumber, anotherPerson } = current;
  if (anotherPerson || (name.trim() !== '' && !nameFromNumber)) return { name, nameFromNumber };
  const phone = checkPhone(phoneText);
  const found = phone.ok ? soleOnPhone(patients, phone.e164) : undefined;
  return { name: found?.name ?? '', nameFromNumber: found !== undefined };
};

/** Whether leaving step 1 would drop something she typed or chose, so it asks first. A number or name the
 * app filled in by itself (a call, search, a missed visit) is not lost: it comes back the same way. */
export const asksBeforeLeaving = ({
  typed,
  name,
  phoneText,
}: {
  typed: boolean;
  name: string;
  phoneText: string;
}): boolean => typed && (name.trim() !== '' || phoneText.trim() !== '');

export const personRecords = (data: PersonData, patientId: string, now: string): PersonRecord[] => {
  const nowMs = new Date(now).getTime();
  const today = dayKeyOf(now);
  const own = data.appointments.filter((item) => item.patientId === patientId && item.status === 'active');
  const byStart = (a: Appointment, b: Appointment) => startOf(a) - startOf(b);
  const coming = own.filter((item) => !isOver(item, nowMs)).sort(byStart);
  const past = own.filter((item) => isOver(item, nowMs)).sort((a, b) => byStart(b, a));
  const nextOtherDay = coming.find((item) => dayKeyOf(item.startsAt) !== today);

  const toRecord = (appointment: Appointment, isPast: boolean): PersonRecord => {
    const day = dayKeyOf(appointment.startsAt);
    let label: PersonRecordLabel | null = null;
    if (isPast && appointment.attended !== null) {
      label = appointment.attended ? 'Прийшов' : 'Не прийшов';
    } else if (day === today) {
      // Today's visit keeps "Сьогодні" until it is marked, even once its time is over (8.2).
      label = 'Сьогодні';
    } else if (appointment === nextOtherDay) {
      label = 'Наступний';
    }
    return {
      appointment,
      service: lookup(data.services, appointment.serviceId, 'service'),
      room: lookup(data.rooms, appointment.roomId, 'room'),
      day,
      past: isPast,
      label,
    };
  };

  return [...coming.map((item) => toRecord(item, false)), ...past.map((item) => toRecord(item, true))];
};
