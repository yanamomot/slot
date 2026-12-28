import { Redirect, useLocalSearchParams } from 'expo-router';
import { ArrowLeftRight } from '@/ui/icons';

import { lookup } from '@/data/lookup';
import { useData } from '@/data/store';
import { canChange } from '@/data/visit';
import { withPicks } from '@/features/booking/addons';
import { ManualTimeScreen } from '@/features/booking/ManualTimeScreen';
import { isClockTime } from '@/features/booking/slots';
import { visitRow } from '@/features/day/dayView';
import { useMoveDraft } from '@/features/move/draft';
import { useMoveVisit } from '@/features/move/useMoveVisit';

// "Інший час вручну" of a move: the rules of 4.2 on step 2 of row 5.
const MoveManualTime = () => {
  // at: the time chosen on step 2 for this day, if any.
  const { id, at } = useLocalSearchParams<{ id: string; at?: string }>();
  const data = useData();
  const { draft } = useMoveDraft();
  const { move, keeps } = useMoveVisit(id);
  const { appointment, patient } = visitRow(data, id);
  // Left open past midnight, the visit became a day gone by: there is nothing to move any more.
  if (!canChange(appointment, data.now)) return <Redirect href={{ pathname: '/visit/[id]', params: { id } }} />;
  const service = lookup(data.services, draft.serviceId, 'service');
  const day = draft.browseDay;
  // A link with a time that is not one (a stale or mistyped one).
  if (at !== undefined && !isClockTime(at)) return <Redirect href={{ pathname: '/visit/[id]/time', params: { id } }} />;

  return (
    <ManualTimeScreen
      // The visit does not stand in its own way.
      schedule={{ ...data, appointments: data.appointments.filter((item) => item.id !== appointment.id) }}
      now={data.now}
      service={withPicks(service, draft.addons)}
      day={day}
      at={at}
      patientId={appointment.patientId}
      patientName={patient.name}
      picked={[]}
      question="Перенести все одно?"
      saveLabel={(start) => `Перенести на ${start}`}
      saveIcon={ArrowLeftRight}
      refusalOf={(start) => (keeps({ day, time: start }) ? 'Це теперішній час запису. Виберіть інший.' : null)}
      onSave={(start) => move({ day, time: start })}
    />
  );
};

export default MoveManualTime;
