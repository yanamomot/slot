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
  WorkingHours,
} from './types';
import type { StoredData } from './db/repository';

// Test data of the prototype: the demo day Tuesday 15 December 2026 at 10:15, the past Monday
// (screen 7.6) and the reminder calls for Wednesday (7.3). A dev build puts it into an empty local
// database. Names and numbers are made up.

export const DEMO_NOW = '2026-12-15T10:15:00+02:00';

/** The Google account of the demo (12.1); example.com is reserved for examples. */
export const DEMO_ACCOUNT_EMAIL = 'mama@example.com';

export const rooms: readonly Room[] = [
  { id: 'room-endo', name: 'Ендоскопія', color: 'blue', hidden: false },
  { id: 'room-us', name: 'УЗІ', color: 'purple', hidden: false },
];

const weekdays = [1, 2, 3, 4, 5] as const;

export const workingHours: readonly WorkingHours[] = [
  ...weekdays.map((weekday) => ({
    id: `wh-endo-${weekday}`,
    roomId: 'room-endo',
    weekday,
    start: '08:00',
    end: '14:00',
  })),
  { id: 'wh-endo-6', roomId: 'room-endo', weekday: 6, start: '09:00', end: '12:00' },
  ...weekdays.map((weekday) => ({
    id: `wh-us-${weekday}`,
    roomId: 'room-us',
    weekday,
    start: '09:00',
    end: '16:00',
  })),
];

export const dailyBreaks: readonly DailyBreak[] = [{ id: 'break-us', roomId: 'room-us', start: '12:30', end: '13:30' }];

// Nothing is closed in the demo; row 11 adds closures.
export const closures: readonly Closure[] = [];

export const services: readonly Service[] = [
  { id: 'svc-gastro', roomId: 'room-endo', name: 'Гастроскопія', durationMin: 30, priceKop: 180_000, hidden: false },
  { id: 'svc-colono', roomId: 'room-endo', name: 'Колоноскопія', durationMin: 45, priceKop: 260_000, hidden: false },
  {
    id: 'svc-gastro-colono',
    roomId: 'room-endo',
    name: 'Гастро + колоно',
    durationMin: 60,
    priceKop: 390_000,
    hidden: false,
  },
  {
    id: 'svc-us-abdomen',
    roomId: 'room-us',
    name: 'УЗІ черевної порожнини',
    durationMin: 20,
    priceKop: 75_000,
    hidden: false,
  },
  {
    id: 'svc-us-thyroid',
    roomId: 'room-us',
    name: 'УЗІ щитовидної залози',
    durationMin: 15,
    priceKop: 60_000,
    hidden: false,
  },
  { id: 'svc-us-kidneys', roomId: 'room-us', name: 'УЗІ нирок', durationMin: 20, priceKop: 65_000, hidden: false },
];

// Numbers seen in the prototype are used as shown; the rest are placeholders in an unused range.
export const patients: readonly Patient[] = [
  { id: 'pt-koval', name: 'Коваль Ірина', phoneE164: '+380999110006' },
  { id: 'pt-melnyk', name: 'Мельник Петро', phoneE164: '+380999110008' },
  { id: 'pt-shevchuk', name: 'Шевчук Андрій', phoneE164: '+380990000001' },
  { id: 'pt-honchar', name: 'Гончар Олег', phoneE164: '+380990000002' },
  { id: 'pt-lysenko', name: 'Лисенко Ганна', phoneE164: '+380999110007' },
  { id: 'pt-bondar', name: 'Бондар Оксана Іванівна', phoneE164: '+380999110004' },
  { id: 'pt-kravets', name: 'Кравець Ніна', phoneE164: '+380990000003' },
  { id: 'pt-tkachenko', name: 'Ткаченко Марія', phoneE164: '+380990000004' },
  { id: 'pt-ivanenko', name: 'Іваненко Петро', phoneE164: '+380990000005' },
  { id: 'pt-hnatiuk', name: 'Гнатюк Тарас', phoneE164: '+380990000006' },
  { id: 'pt-moroz', name: 'Мороз Алла', phoneE164: '+380990000007' },
  { id: 'pt-petrenko', name: 'Петренко Ігор', phoneE164: '+380990000008' },
  { id: 'pt-kovalchuk', name: 'Ковальчук Олена', phoneE164: '+380990000009' },
  { id: 'pt-savchuk', name: 'Савчук Марина', phoneE164: '+380990000010' },
  // Two of the seven reminder calls on 16 December are below the fold in the prototype.
  { id: 'pt-boiko', name: 'Бойко Василь', phoneE164: '+380990000011' },
  { id: 'pt-romanenko', name: 'Романенко Юлія', phoneE164: '+380990000012' },
  // Step 1 of a new booking (3.2, 3.3): a known caller and two people on one number.
  { id: 'pt-melnyk-taras', name: 'Мельник Тарас', phoneE164: '+380999110003' },
  { id: 'pt-lysenko-marko', name: 'Лисенко Марко', phoneE164: '+380999110007' },
  // Search (8.1): "Бонд" finds two people.
  { id: 'pt-bondarenko', name: 'Бондаренко Іван', phoneE164: '+380999110002' },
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
    id: 'apt-dec1-1',
    patientId: 'pt-koval',
    serviceId: 'svc-us-kidneys',
    day: DECEMBER_1,
    time: '10:00',
    attended: true,
  },
  {
    id: 'apt-dec8-1',
    patientId: 'pt-melnyk-taras',
    serviceId: 'svc-us-abdomen',
    day: DECEMBER_8,
    time: '09:30',
    attended: true,
  },
  // A second visit Мельник Петро missed, so step 1 warns "Уже 2 рази не прийшов" (7.2).
  {
    id: 'apt-dec1-2',
    patientId: 'pt-melnyk',
    serviceId: 'svc-colono',
    day: DECEMBER_1,
    time: '09:00',
    attended: false,
  },
  { id: 'apt-dec24-1', patientId: 'pt-melnyk-taras', serviceId: 'svc-gastro', day: DECEMBER_24, time: '10:00' },
  {
    id: 'apt-dec4-1',
    patientId: 'pt-bondar',
    serviceId: 'svc-us-kidneys',
    day: DECEMBER_4,
    time: '11:00',
    cancelled: true,
  },
  { id: 'apt-dec22-1', patientId: 'pt-bondarenko', serviceId: 'svc-gastro', day: DECEMBER_22, time: '08:30' },
  { id: 'apt-jan8-1', patientId: 'pt-bondar', serviceId: 'svc-us-kidneys', day: JANUARY_8, time: '10:00' },
  { id: 'apt-sat-1', patientId: 'pt-boiko', serviceId: 'svc-gastro-colono', day: SATURDAY, time: '09:00' },
  { id: 'apt-sat-2', patientId: 'pt-moroz', serviceId: 'svc-gastro-colono', day: SATURDAY, time: '10:00' },
  { id: 'apt-sat-3', patientId: 'pt-petrenko', serviceId: 'svc-gastro-colono', day: SATURDAY, time: '11:00' },
  // Monday 14 December, a past day (7.6).
  { id: 'apt-mon-1', patientId: 'pt-hnatiuk', serviceId: 'svc-gastro', day: MONDAY, time: '08:00', attended: true },
  { id: 'apt-mon-2', patientId: 'pt-moroz', serviceId: 'svc-us-kidneys', day: MONDAY, time: '08:30', attended: true },
  { id: 'apt-mon-3', patientId: 'pt-lysenko', serviceId: 'svc-colono', day: MONDAY, time: '09:00', attended: false },
  {
    id: 'apt-mon-4',
    patientId: 'pt-petrenko',
    serviceId: 'svc-us-abdomen',
    day: MONDAY,
    time: '10:00',
    attended: true,
  },
  { id: 'apt-mon-5', patientId: 'pt-kravets', serviceId: 'svc-gastro', day: MONDAY, time: '11:00', attended: true },
  // Tuesday 15 December, today (2.1, 7.1).
  { id: 'apt-1', patientId: 'pt-koval', serviceId: 'svc-gastro', day: TUESDAY, time: '08:00', attended: true },
  { id: 'apt-2', patientId: 'pt-melnyk', serviceId: 'svc-colono', day: TUESDAY, time: '08:30', attended: false },
  { id: 'apt-3', patientId: 'pt-shevchuk', serviceId: 'svc-gastro-colono', day: TUESDAY, time: '10:00' },
  { id: 'apt-4', patientId: 'pt-honchar', serviceId: 'svc-gastro', day: TUESDAY, time: '11:30' },
  { id: 'apt-5', patientId: 'pt-lysenko', serviceId: 'svc-colono', day: TUESDAY, time: '12:00' },
  { id: 'apt-6', patientId: 'pt-bondar', serviceId: 'svc-us-abdomen', day: TUESDAY, time: '09:30' },
  { id: 'apt-7', patientId: 'pt-kravets', serviceId: 'svc-us-kidneys', day: TUESDAY, time: '10:00' },
  { id: 'apt-8', patientId: 'pt-tkachenko', serviceId: 'svc-us-thyroid', day: TUESDAY, time: '11:30' },
  { id: 'apt-9', patientId: 'pt-ivanenko', serviceId: 'svc-us-kidneys', day: TUESDAY, time: '14:30' },
  // Wednesday 16 December, tomorrow: the reminder calls (7.3).
  {
    id: 'apt-wed-1',
    patientId: 'pt-kovalchuk',
    serviceId: 'svc-gastro',
    day: WEDNESDAY,
    time: '08:00',
    reminder: 'confirmed',
  },
  {
    id: 'apt-wed-2',
    patientId: 'pt-petrenko',
    serviceId: 'svc-us-abdomen',
    day: WEDNESDAY,
    time: '09:30',
    reminder: 'confirmed',
  },
  {
    id: 'apt-wed-3',
    patientId: 'pt-savchuk',
    serviceId: 'svc-colono',
    day: WEDNESDAY,
    time: '10:00',
    reminder: 'no_answer',
  },
  { id: 'apt-wed-4', patientId: 'pt-hnatiuk', serviceId: 'svc-gastro', day: WEDNESDAY, time: '11:00' },
  { id: 'apt-wed-5', patientId: 'pt-moroz', serviceId: 'svc-us-kidneys', day: WEDNESDAY, time: '11:30' },
  { id: 'apt-wed-6', patientId: 'pt-boiko', serviceId: 'svc-colono', day: WEDNESDAY, time: '12:00' },
  { id: 'apt-wed-7', patientId: 'pt-romanenko', serviceId: 'svc-us-thyroid', day: WEDNESDAY, time: '13:40' },
];

export const appointments: readonly Appointment[] = demoAppointments.map(appointment);

export const demoData: StoredData = { rooms, workingHours, dailyBreaks, closures, services, patients, appointments };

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
