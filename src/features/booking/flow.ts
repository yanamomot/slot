import { useState } from 'react';

import { useData } from '@/data/store';
import type { Service, ServiceAddon } from '@/data/types';
import { isoAt } from '@/format/date';
import { checkPhone } from '@/format/phone';
import { useGuardedRouter } from '@/hooks/useGuardedRouter';
import { useSingleFlight } from '@/hooks/useSingleFlight';

import { picksOf, withPicks } from './addons';
import { withoutBooking } from './correction';
import { useBookingDraft, type BookingDraft } from './draft';
import { knownPatient } from './person';
import { firstStalePick, type TimePick } from './pick';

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
 * `takeTime` takes the time of procedure `index` and moves on: to the time of the next procedure, or, after the
 * last one, saves the visits and opens "Записано!". `replace` leaves the current screen out of the
 * way back, as "Інший час вручну" does. A time picked that passed or was taken meanwhile is not saved:
 * the app goes back to its step, which is still in the stack. `saving` is true while the visits are being written.
 */
export const useTakeTime = () => {
  const router = useGuardedRouter();
  const data = useData();
  const { draft, pick, browse, saved } = useBookingDraft();
  // A second tap on "Записати" before "Записано!" opens must not book the visits again.
  const once = useSingleFlight('leave');
  const [saving, setSaving] = useState(false);

  const takeTime = async (index: number, slot: TimePick, how: 'push' | 'replace') => {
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
    await once(async () => {
      const picks = { ...draft.picks, [service.id]: slot };
      const patient = knownPatient(draft, data.patients);
      const others = withoutBooking(data.appointments, draft.correcting);
      // Back to the step of the first time that cannot stay, which says why.
      const showStale = (stale: number) => {
        const staleProcedure = procedures[stale];
        const stalePick = staleProcedure && picks[staleProcedure.id];
        if (!stalePick) return false;
        browse(stalePick.day);
        // The step in front already shows the taken time; for any other one the screens above it close.
        if (stale !== index || how === 'replace') {
          router.dismissTo({ pathname: '/book/[day]/time', params: { day: draft.day, index: String(stale) } });
        }
        return true;
      };
      if (showStale(firstStalePick(others, procedures, picks, patient?.id ?? null, data.now))) return false;
      const phone = checkPhone(draft.phoneText);
      if (!phone.ok) {
        throw new Error('Step 3 is reached only with a checked number');
      }
      const items = procedures.map((item) => {
        const picked = picks[item.id];
        if (!picked) {
          throw new Error(`No time picked for ${item.id}`);
        }
        const addons = picksOf(data.serviceAddons, draft.addonIds[item.id] ?? []);
        return { serviceId: item.id, startsAt: isoAt(picked.day, picked.time), addons };
      });
      setSaving(true);
      // A correction takes the booking it corrects off in the same write (2.6).
      // Judged again at the write: one tried again after a failed save may come when the time is gone.
      let staleAtWrite = -1;
      const done = await data.book(
        patient ? { id: patient.id } : { name: draft.name.trim(), phoneE164: phone.e164 },
        items,
        draft.correcting,
        // Also keeps which time is gone, for showStale below: it runs inside the write, before book resolves.
        (appointments, now) => {
          staleAtWrite = firstStalePick(appointments, procedures, picks, patient?.id ?? null, now);
          return staleAtWrite === -1;
        },
      );
      // Not saved, or the time is gone: the step stays and shows it, and "Записати" can be tapped again.
      if (!done) {
        setSaving(false);
        showStale(staleAtWrite);
        return false;
      }
      saved(done);
      go({ pathname: '/book/[day]/done', params: { day: draft.day } });
      return true;
    });
  };

  return { takeTime, saving };
};
