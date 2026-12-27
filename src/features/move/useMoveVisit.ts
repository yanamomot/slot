import { useData } from '@/data/store';
import type { Slot } from '@/features/booking/slots';
import { visitRow } from '@/features/day/dayView';
import { dayKeyOf, formatShortDate, isoAt } from '@/format/date';
import { surnameOf } from '@/format/text';
import { useGuardedRouter } from '@/hooks/useGuardedRouter';
import { useSingleFlight } from '@/hooks/useSingleFlight';

import { useMoveDraft } from './draft';
import { keepsVisit } from './keepsVisit';

/** The save of a move, from step 2 and from "Інший час вручну": the visit goes to the time, the app
 * goes back to where the move began and offers "Відмінити" (5.5). */
export const useMoveVisit = (id: string) => {
  const router = useGuardedRouter();
  const data = useData();
  const { draft, fromReminders } = useMoveDraft();
  // A second tap on "Перенести" before the day opens must not move the visit twice (specification).
  const once = useSingleFlight();
  const { appointment, patient } = visitRow(data, id);

  return {
    keeps: (slot: Slot): boolean => keepsVisit(appointment, { serviceId: draft.serviceId, slot, addons: draft.addons }),
    move: (slot: Slot) =>
      once(async () => {
        const previous = await data.move(appointment.id, {
          serviceId: draft.serviceId,
          startsAt: isoAt(slot.day, slot.time),
          addons: draft.addons,
        });
        // Not saved: the screen stays, and "Перенести" can be tapped again.
        if (!previous) return false;
        data.offerUndo({
          text: `${surnameOf(patient.name)} перенесено на`,
          detail: `${formatShortDate(slot.day)}, ${slot.time}`,
          undo: () => data.restore(previous),
        });
        router.dismissTo(
          fromReminders ? '/reminders' : { pathname: '/', params: { date: dayKeyOf(appointment.startsAt) } },
        );
        return true;
      }),
  };
};
