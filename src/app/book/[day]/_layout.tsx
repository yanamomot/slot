import { Redirect, Stack, useLocalSearchParams } from 'expo-router';

import { BookingDraftProvider, type BookingStart } from '@/features/booking/draft';
import { isDayKey } from '@/format/date';
import { useTheme } from '@/theme/theme';

// The steps of a new booking (row 2). The draft lives here, above the steps, so going back to a
// step keeps what was entered; leaving the flow drops it.
const BookingLayout = () => {
  // From search (8.1, 8.3): the person found, or the name or number typed when no one was.
  const { day, patientId, name, phone } = useLocalSearchParams<{
    day: string;
    patientId?: string;
    name?: string;
    phone?: string;
  }>();
  const { colors } = useTheme();
  if (!isDayKey(day)) {
    return <Redirect href="/" />;
  }
  return (
    <BookingDraftProvider day={day} start={startOf(patientId, name, phone)}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />
    </BookingDraftProvider>
  );
};

const startOf = (patientId?: string, name?: string, phone?: string): BookingStart | null => {
  if (patientId !== undefined) return { kind: 'found', patientId };
  if (name !== undefined || phone !== undefined) return { kind: 'new', name: name ?? '', phoneText: phone ?? '' };
  return null;
};

export default BookingLayout;
