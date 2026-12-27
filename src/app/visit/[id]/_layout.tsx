import { Redirect, useLocalSearchParams } from 'expo-router';

import { useData } from '@/data/store';
import { MoveDraftProvider } from '@/features/move/draft';
import { dayKeyOf } from '@/format/date';
import { ScreenStack } from '@/ui/ScreenStack';

// One visit: its card (5.1), the move (5.2–5.4) and the patient's details (6.3). The move draft lives
// here, above its steps; it starts from the visit's procedure and day, or today for a visit gone by.
const VisitLayout = () => {
  const { id, from } = useLocalSearchParams<{ id: string; from?: 'reminders' }>();
  const { appointments, now } = useData();
  const visit = appointments.find((item) => item.id === id);
  if (!visit) {
    return <Redirect href="/" />;
  }
  const day = dayKeyOf(visit.startsAt);
  const today = dayKeyOf(now);
  return (
    <MoveDraftProvider
      serviceId={visit.serviceId}
      addons={visit.addons}
      day={day < today ? today : day}
      fromReminders={from === 'reminders'}
    >
      <ScreenStack />
    </MoveDraftProvider>
  );
};

export default VisitLayout;
