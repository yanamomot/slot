import { totalsOf } from '@/data/addons';
import type { ClinicState, Service, ServiceAddon } from '@/data/types';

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
      // A visit keeps the minutes of its own add-ons on top of the procedure's.
      visitIds.has(item.id) ? { ...item, durationMin: totalsOf(service, item.addons).durationMin } : item,
    ),
  };
};

/** Whether saving a procedure has to ask about the booked visits: its length changed and some are to come. */
export const asksAboutBooked = (existing: Service | undefined, durationMin: number, coming: number): boolean =>
  existing !== undefined && existing.durationMin !== durationMin && coming > 0;

/** The add-ons of one procedure as edited, in their order. One taken away is hidden while a visit has it
 * (a visit keeps a copy, but the catalogue keeps the trace), otherwise it goes, as procedures do. A
 * hidden one is not on the screen, so it stays, as do the add-ons of other procedures. */
export const withAddons = (clinic: ClinicState, serviceId: string, addons: readonly ServiceAddon[]): ClinicState => {
  const edited = new Map(addons.map((item) => [item.id, item]));
  const picked = new Set(clinic.appointments.flatMap((item) => item.addons.map(({ id }) => id)));
  const existing = new Set(clinic.serviceAddons.map(({ id }) => id));
  return {
    ...clinic,
    serviceAddons: [
      ...clinic.serviceAddons.flatMap((item) => {
        if (item.serviceId !== serviceId) return [item];
        const next = edited.get(item.id);
        if (next) return [next];
        if (item.hidden) return [item];
        return picked.has(item.id) ? [{ ...item, hidden: true }] : [];
      }),
      ...addons.filter(({ id }) => !existing.has(id)),
    ],
  };
};
