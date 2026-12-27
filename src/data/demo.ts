import type {
  ActiveCall,
  Appointment,
  CallLogEntry,
  Closure,
  DailyBreak,
  Patient,
  ReminderMark,
  Room,
  Service,
  ServiceAddon,
  Weekday,
  WorkingHours,
} from './types';
import { WEEKDAYS } from './types';
import type { StoredData } from './db/repository';
import { addDaysToKey, addDaysToMoment, dayKeyOf, daysBetweenKeys, DAYS_PER_WEEK, type DayKey } from '@/format/date';

import { demoId } from './demoIds';

// Test data of the prototype: the demo day Tuesday 15 December 2026 at 10:15, the past Monday
// (screen 7.6) and the reminder calls for Wednesday (7.3). The unit tests use it as it is; a dev build
// moves it to the day of its clock (`demoDataOn`, slot://dev/reset). Names and numbers are made up.

export const DEMO_NOW = '2026-12-15T10:15:00+02:00';
/** The morning after the demo day, for a flow that crosses midnight. */
export const DEMO_NEXT_MORNING = '2026-12-16T08:00:00+02:00';

export const rooms: readonly Room[] = [
  { id: demoId('room-endo'), name: 'Ендоскопія', color: 'blue', hidden: false },
  { id: demoId('room-us'), name: 'УЗІ', color: 'purple', hidden: false },
];

const weekdays = [1, 2, 3, 4, 5] as const;

type DemoHours = { room: 'endo' | 'us'; weekday: Weekday; start: string; end: string };

const demoHours: readonly DemoHours[] = [
  ...weekdays.map((weekday) => ({ room: 'endo' as const, weekday, start: '08:00', end: '14:00' })),
  { room: 'endo', weekday: 6, start: '09:00', end: '12:00' },
  ...weekdays.map((weekday) => ({ room: 'us' as const, weekday, start: '09:00', end: '16:00' })),
];

// The id follows the room and the weekday, so the hours of one weekday keep their id when the demo moves
// to another day (`demoDataOn`): the local database allows one row per room and weekday.
const hoursRow = ({ room, weekday, start, end }: DemoHours): WorkingHours => ({
  id: demoId(`wh-${room}-${weekday}`),
  roomId: demoId(`room-${room}`),
  weekday,
  start,
  end,
});

export const workingHours: readonly WorkingHours[] = demoHours.map(hoursRow);

// A break of the ultrasound room on each of its working days, and a second, short one on Monday; the id
// follows the weekday, as the hours do.
type DemoBreak = { name: 'break-us' | 'break-us-short'; weekday: Weekday; start: string; end: string };

const demoBreaks: readonly DemoBreak[] = [
  ...weekdays.map((weekday) => ({ name: 'break-us' as const, weekday, start: '12:30', end: '13:30' })),
  { name: 'break-us-short', weekday: 1, start: '15:00', end: '15:15' },
];

const breakRow = ({ name, weekday, start, end }: DemoBreak): DailyBreak => ({
  id: demoId(`${name}-${weekday}`),
  roomId: demoId('room-us'),
  weekday,
  start,
  end,
});

export const dailyBreaks: readonly DailyBreak[] = demoBreaks.map(breakRow);

// Nothing is closed in the demo; row 11 adds closures.
export const closures: readonly Closure[] = [];

export const services: readonly Service[] = [
  {
    id: demoId('svc-gastro'),
    roomId: demoId('room-endo'),
    name: 'Гастроскопія',
    durationMin: 30,
    priceKop: 180_000,
    hidden: false,
  },
  {
    id: demoId('svc-colono'),
    roomId: demoId('room-endo'),
    name: 'Колоноскопія',
    durationMin: 45,
    priceKop: 260_000,
    hidden: false,
  },
  {
    id: demoId('svc-gastro-colono'),
    roomId: demoId('room-endo'),
    name: 'Гастро + колоно',
    durationMin: 60,
    priceKop: 390_000,
    hidden: false,
  },
  {
    id: demoId('svc-us-abdomen'),
    roomId: demoId('room-us'),
    name: 'УЗІ черевної порожнини',
    durationMin: 20,
    priceKop: 75_000,
    hidden: false,
  },
  {
    id: demoId('svc-us-thyroid'),
    roomId: demoId('room-us'),
    name: 'УЗІ щитовидної залози',
    durationMin: 15,
    priceKop: 60_000,
    hidden: false,
  },
  {
    id: demoId('svc-us-kidneys'),
    roomId: demoId('room-us'),
    name: 'УЗІ нирок',
    durationMin: 20,
    priceKop: 65_000,
    hidden: false,
  },
];

// Numbers seen in the prototype are used as shown; the rest are placeholders in an unused range.
// Гастроскопія offers a biopsy, which takes time and costs, and sedation, which only costs.
export const serviceAddons: readonly ServiceAddon[] = [
  {
    id: demoId('addon-biopsy'),
    serviceId: demoId('svc-gastro'),
    name: 'Біопсія',
    durationMin: 15,
    priceKop: 40_000,
    hidden: false,
  },
  {
    id: demoId('addon-sedation'),
    serviceId: demoId('svc-gastro'),
    name: 'Седація',
    durationMin: null,
    priceKop: 60_000,
    hidden: false,
  },
];

export const patients: readonly Patient[] = [
  { id: demoId('pt-koval'), name: 'Коваль Ірина', phoneE164: '+380999110006' },
  { id: demoId('pt-melnyk'), name: 'Мельник Петро', phoneE164: '+380999110008' },
  { id: demoId('pt-shevchuk'), name: 'Шевчук Андрій', phoneE164: '+380990000001' },
  { id: demoId('pt-honchar'), name: 'Гончар Олег', phoneE164: '+380990000002' },
  { id: demoId('pt-lysenko'), name: 'Лисенко Ганна', phoneE164: '+380999110007' },
  { id: demoId('pt-bondar'), name: 'Бондар Оксана Іванівна', phoneE164: '+380999110004' },
  { id: demoId('pt-kravets'), name: 'Кравець Ніна', phoneE164: '+380990000003' },
  { id: demoId('pt-tkachenko'), name: 'Ткаченко Марія', phoneE164: '+380990000004' },
  { id: demoId('pt-ivanenko'), name: 'Іваненко Петро', phoneE164: '+380990000005' },
  { id: demoId('pt-hnatiuk'), name: 'Гнатюк Тарас', phoneE164: '+380990000006' },
  { id: demoId('pt-moroz'), name: 'Мороз Алла', phoneE164: '+380990000007' },
  { id: demoId('pt-petrenko'), name: 'Петренко Ігор', phoneE164: '+380990000008' },
  { id: demoId('pt-kovalchuk'), name: 'Ковальчук Олена', phoneE164: '+380990000009' },
  { id: demoId('pt-savchuk'), name: 'Савчук Марина', phoneE164: '+380990000010' },
  // Two of the seven reminder calls on 16 December are below the fold in the prototype.
  { id: demoId('pt-boiko'), name: 'Бойко Василь', phoneE164: '+380990000011' },
  { id: demoId('pt-romanenko'), name: 'Романенко Юлія', phoneE164: '+380990000012' },
  // Step 1 of a new booking (3.2, 3.3): a known caller and two people on one number.
  { id: demoId('pt-melnyk-taras'), name: 'Мельник Тарас', phoneE164: '+380999110003' },
  { id: demoId('pt-lysenko-marko'), name: 'Лисенко Марко', phoneE164: '+380999110007' },
  // Search (8.1): "Бонд" finds two people.
  { id: demoId('pt-bondarenko'), name: 'Бондаренко Іван', phoneE164: '+380999110002' },
];

const serviceById = new Map(services.map((service) => [service.id, service]));

type DemoAppointment = {
  id: string;
  patientId: string;
  serviceId: string;
  day: string;
  time: string;
  attended?: boolean;
  reminder?: ReminderMark;
  cancelled?: boolean;
};

const appointment = ({
  id,
  patientId,
  serviceId,
  day,
  time,
  attended,
  reminder,
  cancelled,
}: DemoAppointment): Appointment => {
  const service = serviceById.get(serviceId);
  if (!service) {
    throw new Error(`Demo data: unknown service ${serviceId}`);
  }
  return {
    id,
    patientId,
    serviceId,
    roomId: service.roomId,
    startsAt: `${day}T${time}:00+02:00`,
    durationMin: service.durationMin,
    priceKop: service.priceKop,
    addons: [],
    status: cancelled === true ? 'cancelled' : 'active',
    attended: attended ?? null,
    reminder: reminder ?? null,
    // The demo's reminder calls were made this morning.
    reminderAt: reminder ? DEMO_NOW : null,
  };
};

const MONDAY = '2026-12-14';
// Earlier and later visits, seen only in "Записи цієї людини" (2.2, 3.2).
const DECEMBER_1 = '2026-12-01';
const DECEMBER_8 = '2026-12-08';
const DECEMBER_24 = '2026-12-24';
// Search (8.1): a cancelled visit, one next week and one next month.
const DECEMBER_4 = '2026-12-04';
const DECEMBER_22 = '2026-12-22';
const JANUARY_8 = '2027-01-08';
const TUESDAY = '2026-12-15';
const WEDNESDAY = '2026-12-16';
// Saturday 19 December: the endoscopy room is booked out (4.3).
const SATURDAY = '2026-12-19';

const demoAppointments: readonly DemoAppointment[] = [
  {
    id: demoId('apt-dec1-1'),
    patientId: demoId('pt-koval'),
    serviceId: demoId('svc-us-kidneys'),
    day: DECEMBER_1,
    time: '10:00',
    attended: true,
  },
  {
    id: demoId('apt-dec8-1'),
    patientId: demoId('pt-melnyk-taras'),
    serviceId: demoId('svc-us-abdomen'),
    day: DECEMBER_8,
    time: '09:30',
    attended: true,
  },
  // A second visit Мельник Петро missed, so step 1 warns "Уже 2 рази не прийшов" (7.2).
  {
    id: demoId('apt-dec1-2'),
    patientId: demoId('pt-melnyk'),
    serviceId: demoId('svc-colono'),
    day: DECEMBER_1,
    time: '09:00',
    attended: false,
  },
  {
    id: demoId('apt-dec24-1'),
    patientId: demoId('pt-melnyk-taras'),
    serviceId: demoId('svc-gastro'),
    day: DECEMBER_24,
    time: '10:00',
  },
  {
    id: demoId('apt-dec4-1'),
    patientId: demoId('pt-bondar'),
    serviceId: demoId('svc-us-kidneys'),
    day: DECEMBER_4,
    time: '11:00',
    cancelled: true,
  },
  {
    id: demoId('apt-dec22-1'),
    patientId: demoId('pt-bondarenko'),
    serviceId: demoId('svc-gastro'),
    day: DECEMBER_22,
    time: '08:30',
  },
  {
    id: demoId('apt-jan8-1'),
    patientId: demoId('pt-bondar'),
    serviceId: demoId('svc-us-kidneys'),
    day: JANUARY_8,
    time: '10:00',
  },
  {
    id: demoId('apt-sat-1'),
    patientId: demoId('pt-boiko'),
    serviceId: demoId('svc-gastro-colono'),
    day: SATURDAY,
    time: '09:00',
  },
  {
    id: demoId('apt-sat-2'),
    patientId: demoId('pt-moroz'),
    serviceId: demoId('svc-gastro-colono'),
    day: SATURDAY,
    time: '10:00',
  },
  {
    id: demoId('apt-sat-3'),
    patientId: demoId('pt-petrenko'),
    serviceId: demoId('svc-gastro-colono'),
    day: SATURDAY,
    time: '11:00',
  },
  // Monday 14 December, a past day (7.6).
  {
    id: demoId('apt-mon-1'),
    patientId: demoId('pt-hnatiuk'),
    serviceId: demoId('svc-gastro'),
    day: MONDAY,
    time: '08:00',
    attended: true,
  },
  {
    id: demoId('apt-mon-2'),
    patientId: demoId('pt-moroz'),
    serviceId: demoId('svc-us-kidneys'),
    day: MONDAY,
    time: '08:30',
    attended: true,
  },
  {
    id: demoId('apt-mon-3'),
    patientId: demoId('pt-lysenko'),
    serviceId: demoId('svc-colono'),
    day: MONDAY,
    time: '09:00',
    attended: false,
  },
  {
    id: demoId('apt-mon-4'),
    patientId: demoId('pt-petrenko'),
    serviceId: demoId('svc-us-abdomen'),
    day: MONDAY,
    time: '10:00',
    attended: true,
  },
  {
    id: demoId('apt-mon-5'),
    patientId: demoId('pt-kravets'),
    serviceId: demoId('svc-gastro'),
    day: MONDAY,
    time: '11:00',
    attended: true,
  },
  // Tuesday 15 December, today (2.1, 7.1).
  {
    id: demoId('apt-1'),
    patientId: demoId('pt-koval'),
    serviceId: demoId('svc-gastro'),
    day: TUESDAY,
    time: '08:00',
    attended: true,
  },
  {
    id: demoId('apt-2'),
    patientId: demoId('pt-melnyk'),
    serviceId: demoId('svc-colono'),
    day: TUESDAY,
    time: '08:30',
    attended: false,
  },
  {
    id: demoId('apt-3'),
    patientId: demoId('pt-shevchuk'),
    serviceId: demoId('svc-gastro-colono'),
    day: TUESDAY,
    time: '10:00',
  },
  {
    id: demoId('apt-4'),
    patientId: demoId('pt-honchar'),
    serviceId: demoId('svc-gastro'),
    day: TUESDAY,
    time: '11:30',
  },
  {
    id: demoId('apt-5'),
    patientId: demoId('pt-lysenko'),
    serviceId: demoId('svc-colono'),
    day: TUESDAY,
    time: '12:00',
  },
  {
    id: demoId('apt-6'),
    patientId: demoId('pt-bondar'),
    serviceId: demoId('svc-us-abdomen'),
    day: TUESDAY,
    time: '09:30',
  },
  {
    id: demoId('apt-7'),
    patientId: demoId('pt-kravets'),
    serviceId: demoId('svc-us-kidneys'),
    day: TUESDAY,
    time: '10:00',
  },
  {
    id: demoId('apt-8'),
    patientId: demoId('pt-tkachenko'),
    serviceId: demoId('svc-us-thyroid'),
    day: TUESDAY,
    time: '11:30',
  },
  {
    id: demoId('apt-9'),
    patientId: demoId('pt-ivanenko'),
    serviceId: demoId('svc-us-kidneys'),
    day: TUESDAY,
    time: '14:30',
  },
  // Wednesday 16 December, tomorrow: the reminder calls (7.3).
  {
    id: demoId('apt-wed-1'),
    patientId: demoId('pt-kovalchuk'),
    serviceId: demoId('svc-gastro'),
    day: WEDNESDAY,
    time: '08:00',
    reminder: 'confirmed',
  },
  {
    id: demoId('apt-wed-2'),
    patientId: demoId('pt-petrenko'),
    serviceId: demoId('svc-us-abdomen'),
    day: WEDNESDAY,
    time: '09:30',
    reminder: 'confirmed',
  },
  {
    id: demoId('apt-wed-3'),
    patientId: demoId('pt-savchuk'),
    serviceId: demoId('svc-colono'),
    day: WEDNESDAY,
    time: '10:00',
    reminder: 'no_answer',
  },
  {
    id: demoId('apt-wed-4'),
    patientId: demoId('pt-hnatiuk'),
    serviceId: demoId('svc-gastro'),
    day: WEDNESDAY,
    time: '11:00',
  },
  {
    id: demoId('apt-wed-5'),
    patientId: demoId('pt-moroz'),
    serviceId: demoId('svc-us-kidneys'),
    day: WEDNESDAY,
    time: '11:30',
  },
  {
    id: demoId('apt-wed-6'),
    patientId: demoId('pt-boiko'),
    serviceId: demoId('svc-colono'),
    day: WEDNESDAY,
    time: '12:00',
  },
  {
    id: demoId('apt-wed-7'),
    patientId: demoId('pt-romanenko'),
    serviceId: demoId('svc-us-thyroid'),
    day: WEDNESDAY,
    time: '13:40',
  },
];

export const appointments: readonly Appointment[] = demoAppointments.map(appointment);

export const demoData: StoredData = {
  rooms,
  workingHours,
  dailyBreaks,
  closures,
  services,
  serviceAddons,
  patients,
  appointments,
};

const DEMO_DAY: DayKey = dayKeyOf(DEMO_NOW);

/** A weekday some days later: the weekday rows turn with the days, so every visit keeps its hours. */
const turnWeekday = (weekday: Weekday, days: number): Weekday => {
  const turned = (((weekday - 1 + days) % DAYS_PER_WEEK) + DAYS_PER_WEEK) % DAYS_PER_WEEK;
  return WEEKDAYS[turned] ?? weekday;
};

/** The demo with its demo day moved to `day`: every visit, reminder call and closure keeps its place
 * relative to the demo day and its wall-clock time, and the opening hours turn with the weekdays. */
export const demoDataOn = (day: DayKey): StoredData => {
  const days = daysBetweenKeys(DEMO_DAY, day);
  if (days === 0) return demoData;
  return {
    ...demoData,
    workingHours: demoHours.map((item) => hoursRow({ ...item, weekday: turnWeekday(item.weekday, days) })),
    dailyBreaks: demoBreaks.map((item) => breakRow({ ...item, weekday: turnWeekday(item.weekday, days) })),
    closures: closures.map((item) =>
      item.kind === 'days'
        ? { ...item, from: addDaysToKey(item.from, days), to: addDaysToKey(item.to, days) }
        : { ...item, day: addDaysToKey(item.day, days) },
    ),
    appointments: appointments.map((item) => ({
      ...item,
      startsAt: addDaysToMoment(item.startsAt, days),
      reminderAt: item.reminderAt === null ? null : addDaysToMoment(item.reminderAt, days),
    })),
  };
};

// The call on the line when "+ Записати" is pressed (2.2): 01:24 into the call at the demo moment.
export const demoActiveCall: ActiveCall = { phoneE164: '+380999110006', startedAt: '2026-12-15T10:13:36+02:00' };

// The phone's call log of the last days (3.1), newest first.
export const recentCalls: readonly CallLogEntry[] = [
  {
    id: 'call-1',
    phoneE164: '+380999110006',
    kind: 'incoming',
    at: demoActiveCall.startedAt,
    contactName: 'Коваль Ірина',
  },
  { id: 'call-2', phoneE164: '+380999110001', kind: 'missed', at: '2026-12-15T09:52:00+02:00', contactName: null },
  {
    id: 'call-3',
    phoneE164: '+380999110003',
    kind: 'incoming',
    at: '2026-12-15T09:40:00+02:00',
    contactName: 'Мельник Тарас',
  },
  { id: 'call-4', phoneE164: '+380999110009', kind: 'outgoing', at: '2026-12-15T09:15:00+02:00', contactName: null },
  {
    id: 'call-5',
    phoneE164: '+380999110007',
    kind: 'incoming',
    at: '2026-12-14T17:20:00+02:00',
    contactName: 'Лисенко',
  },
  { id: 'call-6', phoneE164: '+380999110005', kind: 'missed', at: '2026-12-14T16:05:00+02:00', contactName: null },
];

/** The demo calls moved to the day of `now`, like the records (`demoDataOn`). */
export const demoCallsOn = (day: DayKey): { activeCall: ActiveCall; recentCalls: readonly CallLogEntry[] } => {
  const days = daysBetweenKeys(DEMO_DAY, day);
  return {
    activeCall: { ...demoActiveCall, startedAt: addDaysToMoment(demoActiveCall.startedAt, days) },
    recentCalls: recentCalls.map((entry) => ({ ...entry, at: addDaysToMoment(entry.at, days) })),
  };
};
