import { Redirect, useLocalSearchParams } from 'expo-router';
import { Check } from 'lucide-react-native';

import { useData } from '@/data/store';
import { withoutBooking } from '@/features/booking/correction';
import { knownPatient, useBookingDraft } from '@/features/booking/draft';
import { proceduresOf, useTakeTime } from '@/features/booking/flow';
import { ManualTimeScreen } from '@/features/booking/ManualTimeScreen';
import { addMinutesToClock, isClockTime } from '@/features/booking/slots';

// "Інший час вручну" of a new booking (4.2).
const ManualTime = () => {
  const data = useData();
  const { draft } = useBookingDraft();
  const takeTime = useTakeTime();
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
  const picked = procedures.flatMap((other) => {
    const slot = draft.picks[other.id];
    if (other.id === service.id || slot?.day !== day) return [];
    return [{ serviceId: other.id, start: slot.time, end: addMinutesToClock(slot.time, other.durationMin) }];
  });

  return (
    <ManualTimeScreen
      // The booking being corrected does not stand in its own way.
      schedule={{ ...data, appointments: withoutBooking(data.appointments, draft.correcting) }}
      now={data.now}
      service={service}
      day={day}
      at={at}
      patientId={knownPatient(draft, data.patients)?.id ?? null}
      patientName={draft.name}
      picked={picked}
      question="Записати все одно?"
      saveLabel={(start) => `Записати на ${start}`}
      saveIcon={Check}
      onSave={(start) => takeTime(index, { day, time: start }, 'replace')}
    />
  );
};

export default ManualTime;
