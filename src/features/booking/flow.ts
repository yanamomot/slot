import { useRef } from 'react';

import { useData } from '@/data/store';
import type { Service, ServiceAddon } from '@/data/types';
import { isoAt } from '@/format/date';
import { checkPhone } from '@/format/phone';
import { useGuardedRouter } from '@/hooks/useGuardedRouter';

import { picksOf, withPicks } from './addons';
import { replaceBooking } from './correction';
import { useBookingDraft, type BookingDraft } from './draft';
import { knownPatient } from './person';
import type { Slot } from './slots';

/** The procedures picked on step 2, in their order, each with the length and price of its ticked add-ons. */
export const proceduresOf = (
  draft: BookingDraft,
  services: readonly Service[],
  addons: readonly ServiceAddon[],
): Service[] =>
  draft.serviceIds.flatMap((id) =>
    services
      .filter((service) => service.id === id)
      .map((service) => withPicks(service, picksOf(addons, draft.addonIds[id] ?? []))),
  );

/**
 * Takes the time of procedure `index` and moves on: to the time of the next procedure, or, after the
 * last one, saves the visits and opens "Записано!". `replace` leaves the current screen out of the
 * way back, as "Інший час вручну" does.
 */
export const useTakeTime = () => {
  const router = useGuardedRouter();
  const data = useData();
  const { draft, pick, saved } = useBookingDraft();
  // A second tap on "Записати" before "Записано!" opens must not book the visits again.
  const booking = useRef(false);

  return async (index: number, slot: Slot, how: 'push' | 'replace') => {
    const procedures = proceduresOf(draft, data.services, data.serviceAddons);
    const service = procedures[index];
    if (!service) {
      throw new Error(`No procedure ${index} in the booking`);
    }
    pick(service.id, slot);
    const go = how === 'push' ? router.push : router.replace;
    if (index + 1 < procedures.length) {
      go({ pathname: '/book/[day]/time', params: { day: draft.day, index: String(index + 1) } });
      return;
    }
    if (booking.current) return;
    booking.current = true;
    const phone = checkPhone(draft.phoneText);
    if (!phone.ok) {
      throw new Error('Step 3 is reached only with a checked number');
    }
    const picks = { ...draft.picks, [service.id]: slot };
    const items = procedures.map((item) => {
      const picked = picks[item.id];
      if (!picked) {
        throw new Error(`No time picked for ${item.id}`);
      }
      const addons = picksOf(data.serviceAddons, draft.addonIds[item.id] ?? []);
      return { serviceId: item.id, startsAt: isoAt(picked.day, picked.time), addons };
    });
    const patient = knownPatient(draft, data.patients);
    const done = await data.book(
      patient ? { id: patient.id } : { name: draft.name.trim(), phoneE164: phone.e164 },
      items,
    );
    if (!done) {
      // Not saved: the step stays, and "Записати" can be tapped again.
      booking.current = false;
      return;
    }
    saved(draft.correcting ? await replaceBooking(data, draft.correcting, done) : done);
    go({ pathname: '/book/[day]/done', params: { day: draft.day } });
  };
};
