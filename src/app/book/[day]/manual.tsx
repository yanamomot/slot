import { Redirect, useLocalSearchParams } from 'expo-router';
import { Check } from '@/ui/icons';

import { useData } from '@/data/store';
import { withoutBooking } from '@/features/booking/correction';
import { useBookingDraft } from '@/features/booking/draft';
import { knownPatient } from '@/features/booking/person';
import { acceptedOver } from '@/features/booking/pick';
import { proceduresOf, useTakeTime } from '@/features/booking/flow';
import { ManualTimeScreen } from '@/features/booking/ManualTimeScreen';
import { addMinutesToClock, isClockTime } from '@/features/booking/slots';
import { manualSaveLabel } from '@/features/booking/timeStep';

// "Інший час вручну" of a new booking (4.2).
const ManualTime = () => {
  const data = useData();
  const { draft } = useBookingDraft();
  const { takeTime } = useTakeTime();
  // at: the time chosen on the step-3 screen for this day, if any.
  const { index: indexParam, at } = useLocalSearchParams<{ index?: string; at?: string }>();
  const index = Number(indexParam ?? '0');
  const procedures = proceduresOf(draft, data.services, data.serviceAddons);
  const service = procedures[index];
  if (!service) {
    return <Redirect href={{ pathname: '/book/[day]/services', params: { day: draft.day } }} />;
  }
  if (at !== undefined && !isClockTime(at)) {
    return <Redirect href={{ pathname: '/book/[day]/time', params: { day: draft.day, index: String(index) } }} />;
  }

  const day = draft.browseDay;
  // With another service after this one, the button only goes on to it, as on step 3.
  const next = procedures[index + 1];
  const picked = procedures.flatMap((other) => {
    const slot = draft.picks[other.id];
    if (other.id === service.id || slot?.day !== day) return [];
    return [{ serviceId: other.id, start: slot.time, end: addMinutesToClock(slot.time, other.durationMin) }];
  });

  // The booking being corrected does not stand in its own way.
  const appointments = withoutBooking(data.appointments, draft.correcting);
  const patientId = knownPatient(draft, data.patients)?.id ?? null;

  return (
    <ManualTimeScreen
      schedule={{ ...data, appointments }}
      now={data.now}
      service={service}
      day={day}
      at={at}
      patientId={patientId}
      patientName={draft.name}
      picked={picked}
      question={next ? 'Взяти цей час все одно?' : 'Записати все одно?'}
      saveLabel={(start) => manualSaveLabel(start, next?.name)}
      saveIcon={next ? undefined : Check}
      onSave={(start) => {
        const slot = { day, time: start };
        const wanted = { roomId: service.roomId, durationMin: service.durationMin, patientId };
        void takeTime(index, { ...slot, over: acceptedOver(appointments, slot, wanted) }, 'replace');
      }}
    />
  );
};

export default ManualTime;
