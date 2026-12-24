import type { Appointment, Patient, Room, Service } from '@/data/types';
import { dayKeyOf, MS_PER_MINUTE, type DayKey } from '@/format/date';

// "Записи цієї людини" under step 1 (2.2, 3.2): first every visit to come, then the past ones.

export type PersonRecordLabel = 'Сьогодні' | 'Наступний' | 'Прийшов' | 'Не прийшов';

export type PersonRecord = {
  appointment: Appointment;
  service: Service;
  room: Room;
  day: DayKey;
  /** Over: shown grey and opens the view of its day; a visit to come opens its card. */
  past: boolean;
  label: PersonRecordLabel | null;
};

type PersonData = {
  appointments: readonly Appointment[];
  services: readonly Service[];
  rooms: readonly Room[];
};

export const patientsOnPhone = (patients: readonly Patient[], phoneE164: string): Patient[] =>
  patients.filter((patient) => patient.phoneE164 === phoneE164);

const lookup = <T extends { id: string }>(items: readonly T[], id: string, what: string): T => {
  const item = items.find((candidate) => candidate.id === id);
  if (!item) {
    throw new Error(`No ${what} ${id}`);
  }
  return item;
};

/** When a visit is over, in ms. */
export const endOf = ({ startsAt, durationMin }: Appointment): number =>
  new Date(startsAt).getTime() + durationMin * MS_PER_MINUTE;

export const personRecords = (data: PersonData, patientId: string, now: string): PersonRecord[] => {
  const nowMs = new Date(now).getTime();
  const today = dayKeyOf(now);
  const own = data.appointments.filter((item) => item.patientId === patientId && item.status === 'active');
  const byStart = (a: Appointment, b: Appointment) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime();
  const coming = own.filter((item) => endOf(item) > nowMs).sort(byStart);
  const past = own.filter((item) => endOf(item) <= nowMs).sort((a, b) => byStart(b, a));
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
