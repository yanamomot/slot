import { lookup } from '@/data/lookup';
import { useData } from '@/data/store';
import { useUndo } from '@/data/undo';
import type { Slot } from '@/data/slots';
import { withPicks } from '@/features/booking/addons';
import { pickStateOf, type TimePick, type Wanted } from '@/features/booking/pick';
import { visitRow } from '@/features/day/dayView';
import { dayKeyOf, formatShortDate, isoAt } from '@/format/date';
import { surnameOf } from '@/format/text';
import { useSingleFlight } from '@/hooks/useSingleFlight';

import { useMoveDraft } from './draft';
import { keepsVisit } from './keepsVisit';
import { useLeaveVisit } from './useLeaveVisit';

/** The save of a move, from step 2 and from "Інший час вручну": the visit goes to the time, the app
 * goes back to where the card was opened from and offers "Відмінити" (5.5). */
export const useMoveVisit = (id: string) => {
  const leaveVisit = useLeaveVisit();
  const data = useData();
  const { offerUndo } = useUndo();
  const { draft, from } = useMoveDraft();
  // A second tap on "Перенести" before the day opens must not move the visit twice (specification).
  const once = useSingleFlight('leave');
  const { appointment, patient } = visitRow(data, id);
  const service = lookup(data.services, draft.serviceId, 'service');
  const wanted: Wanted = {
    roomId: service.roomId,
    durationMin: withPicks(service, draft.addons).durationMin,
    patientId: appointment.patientId,
  };

  return {
    /** What the new time is for: the room, the length with the add-ons, and the patient. */
    wanted,
    keeps: (slot: Slot): boolean => keepsVisit(appointment, { serviceId: draft.serviceId, slot, addons: draft.addons }),
    move: (slot: TimePick) =>
      once(async () => {
        const previous = await data.move(
          appointment.id,
          { serviceId: draft.serviceId, startsAt: isoAt(slot.day, slot.time), addons: draft.addons },
          // Judged again at the write: one tried again after a failed save may come when the time is gone.
          (others, now) => pickStateOf(others, slot, wanted, now) === 'free',
        );
        // Not saved, or the time is gone: the screen stays and shows it, and "Перенести" can be tapped again.
        if (!previous) return false;
        offerUndo({
          text: `${surnameOf(patient.name)} перенесено на`,
          detail: `${formatShortDate(slot.day)}, ${slot.time}`,
          undo: () => data.restore(previous),
        });
        leaveVisit(
          from === 'reminders' ? '/reminders' : { pathname: '/', params: { date: dayKeyOf(appointment.startsAt) } },
        );
        return true;
      }),
  };
};
