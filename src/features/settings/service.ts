import type { ClinicState, Service } from '@/data/types';

// Saving a procedure (9.2–9.4). Booked visits keep their own room, length and price: a new price or room
// is for new visits only, and a new length reaches the booked ones only when asked (withLengthForBooked).

export const withService = (clinic: ClinicState, service: Service): ClinicState => ({
  ...clinic,
  services: clinic.services.some(({ id }) => id === service.id)
    ? clinic.services.map((item) => (item.id === service.id ? service : item))
    : [...clinic.services, service],
});

/** "І для записаних" (9.4): the given booked visits take the procedure's new length, nothing else. */
export const withLengthForBooked = (
  clinic: ClinicState,
  service: Service,
  visitIds: ReadonlySet<string>,
): ClinicState => {
  const next = withService(clinic, service);
  return {
    ...next,
    appointments: next.appointments.map((item) =>
      visitIds.has(item.id) ? { ...item, durationMin: service.durationMin } : item,
    ),
  };
};
