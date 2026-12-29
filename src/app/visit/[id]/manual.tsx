import { useLocalSearchParams } from 'expo-router';
import { ArrowLeftRight } from '@/ui/icons';

import { lookup } from '@/data/lookup';
import { useData } from '@/data/store';
import { canChange } from '@/data/visit';
import { withPicks } from '@/features/booking/addons';
import { ManualTimeScreen } from '@/features/booking/ManualTimeScreen';
import { acceptedOver } from '@/features/booking/pick';
import { isClockTime } from '@/data/slots';
import { visitRow } from '@/features/day/dayView';
import { useMoveDraft } from '@/features/move/draft';
import { useMoveVisit } from '@/features/move/useMoveVisit';
import { DismissTo } from '@/features/navigation/DismissTo';

// "Інший час вручну" of a move: the rules of 4.2 on step 2 of row 5.
const MoveManualTime = () => {
  // at: the time chosen on step 2 for this day, if any.
  const { id, at } = useLocalSearchParams<{ id: string; at?: string }>();
  const data = useData();
  const { draft } = useMoveDraft();
  const { move, keeps, wanted } = useMoveVisit(id);
  const { appointment, patient } = visitRow(data, id);
  // Left open past midnight, the visit became a day gone by: there is nothing to move any more.
  // Cancelled meanwhile (a sync), or its day passed while open: TalkBack hears only the card's header.
  if (!canChange(appointment, data.now))
    return (
      <DismissTo
        href={`/visit/${id}`}
        announce={appointment.status === 'active' ? 'Запис уже не можна перенести.' : 'Запис скасовано.'}
      />
    );
  const service = lookup(data.services, draft.serviceId, 'service');
  const day = draft.browseDay;
  // A link with a time that is not one (a stale or mistyped one).
  if (at !== undefined && !isClockTime(at)) return <DismissTo href={`/visit/${id}/time`} />;

  // The visit does not stand in its own way.
  const others = data.appointments.filter((item) => item.id !== appointment.id);

  return (
    <ManualTimeScreen
      schedule={{ ...data, appointments: others }}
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
      onSave={(start) => {
        const slot = { day, time: start };
        // The visits she agreed to run over stay accepted; one that comes in their way before the write does not.
        void move({ ...slot, over: acceptedOver(others, slot, wanted) });
      }}
    />
  );
};

export default MoveManualTime;
