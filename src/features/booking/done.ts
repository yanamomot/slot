import { lookup } from '@/data/lookup';
import type { Booking } from '@/data/store';
import type { Appointment, Patient, Room, Service } from '@/data/types';
import { dayKeyOf, formatAt, formatTime, formatWeekdayAccusative, type DayKey } from '@/format/date';
import { NBSP } from '@/format/text';

// One-letter words ("у", "а") stay with the next word, so a line never ends with one.
/** What to say on the phone after booking (2.6): "Чекаємо вас у вівторок об 11:00, а потім об 11:45". */
export const sayOnPhone = (visits: readonly Appointment[]): string => {
  const parts = [...visits]
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
    .map((visit, index, sorted) => {
      const day = dayKeyOf(visit.startsAt);
      const at = formatAt(formatTime(visit.startsAt));
      const before = sorted[index - 1];
      return before && dayKeyOf(before.startsAt) === day ? at : `у${NBSP}${formatWeekdayAccusative(day)} ${at}`;
    });
  return `Чекаємо вас ${parts.join(`, а${NBSP}потім `)}`;
};

export type DoneVisit = { appointment: Appointment; service: Service; room: Room };

export type DoneView = {
  patient: Patient;
  /** The saved visits in time order. */
  visits: readonly Appointment[];
  /** The visits grouped by their day, days in order. */
  days: readonly { day: DayKey; visits: readonly DoneVisit[] }[];
  totalKop: number;
};

type DoneData = {
  patients: readonly Patient[];
  appointments: readonly Appointment[];
  services: readonly Service[];
  rooms: readonly Room[];
};

/** What "Записано!" (2.6) shows of a saved booking. */
export const doneView = (data: DoneData, booking: Booking): DoneView => {
  const visits = data.appointments
    .filter(({ id }) => booking.appointmentIds.includes(id))
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const days: { day: DayKey; visits: DoneVisit[] }[] = [];
  for (const appointment of visits) {
    const day = dayKeyOf(appointment.startsAt);
    const visit = {
      appointment,
      service: lookup(data.services, appointment.serviceId, 'service'),
      room: lookup(data.rooms, appointment.roomId, 'room'),
    };
    const last = days[days.length - 1];
    if (last?.day === day) {
      last.visits.push(visit);
    } else {
      days.push({ day, visits: [visit] });
    }
  }
  return {
    patient: lookup(data.patients, booking.patientId, 'patient'),
    visits,
    days,
    totalKop: visits.reduce((sum, { priceKop }) => sum + priceKop, 0),
  };
};
