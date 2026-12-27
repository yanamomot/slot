import type { Appointment, Room, Service, ServiceAddon } from '@/data/types';

type ClinicLists = {
  rooms: readonly Room[];
  services: readonly Service[];
  serviceAddons: readonly ServiceAddon[];
};

/**
 * What "Записати знову" ticks on step 2: the missed procedure and its add-ons, but only those she can
 * see there. A hidden procedure, one of a hidden room, or a hidden add-on is not ticked, because it
 * would be booked without being on the screen.
 */
export const againTicks = (
  missed: Appointment | undefined,
  { rooms, services, serviceAddons }: ClinicLists,
): { serviceIds: string[]; addonIds: Record<string, string[]> } => {
  const serviceIds = services
    .filter(
      ({ id, roomId, hidden }) =>
        id === missed?.serviceId && !hidden && rooms.some((room) => room.id === roomId && !room.hidden),
    )
    .map(({ id }) => id);
  const addonIds = Object.fromEntries(
    serviceIds.map((serviceId) => [
      serviceId,
      (missed?.addons ?? [])
        .filter((pick) => serviceAddons.some(({ id, hidden }) => id === pick.id && !hidden))
        .map(({ id }) => id),
    ]),
  );
  return { serviceIds, addonIds };
};
