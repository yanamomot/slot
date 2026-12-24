import { Redirect, Stack, useLocalSearchParams } from 'expo-router';

import { useData } from '@/data/store';
import { MoveDraftProvider } from '@/features/move/draft';
import { dayKeyOf } from '@/format/date';
import { useTheme } from '@/theme/theme';

// One visit: its card (5.1), the move (5.2–5.4) and the patient's details (6.3). The move draft lives
// here, above its steps; it starts from the visit's procedure and day, or today for a visit gone by.
const VisitLayout = () => {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { appointments, now } = useData();
  const { colors } = useTheme();
  const visit = appointments.find((item) => item.id === id);
  if (!visit) {
    return <Redirect href="/" />;
  }
  const day = dayKeyOf(visit.startsAt);
  const today = dayKeyOf(now);
  return (
    <MoveDraftProvider serviceId={visit.serviceId} day={day < today ? today : day}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />
    </MoveDraftProvider>
  );
};

export default VisitLayout;
