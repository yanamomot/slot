import { Redirect, Stack, useLocalSearchParams } from 'expo-router';

import { BookingDraftProvider, type BookingStart } from '@/features/booking/draft';
import { timeStepId } from '@/features/booking/pick';
import { isDayKey } from '@/format/date';
import { ScreenStack } from '@/features/navigation/ScreenStack';

// The steps of a new booking (row 2). The draft lives here, above the steps, so going back to a
// step keeps what was entered; leaving the flow drops it.
const BookingLayout = () => {
  // From search (8.1, 8.3): the person found, or the name or number typed when no one was.
  // From a missed visit (7.2): the visit to book again.
  const { day, patientId, name, phone, again } = useLocalSearchParams<{
    day: string;
    patientId?: string;
    name?: string;
    phone?: string;
    again?: string;
  }>();
  if (!isDayKey(day)) {
    return <Redirect href="/" />;
  }
  return (
    <BookingDraftProvider day={day} start={startOf(patientId, name, phone, again)}>
      <ScreenStack>
        {/* Each service's time is a screen of its own, so a stale pick goes back to its step instead of
            pushing a second copy of it. */}
        <Stack.Screen name="time" dangerouslySingular={(_name, params) => timeStepId(params.index)} />
      </ScreenStack>
    </BookingDraftProvider>
  );
};

const startOf = (patientId?: string, name?: string, phone?: string, again?: string): BookingStart | null => {
  if (again !== undefined) return { kind: 'again', appointmentId: again };
  if (patientId !== undefined) return { kind: 'found', patientId };
  if (name !== undefined || phone !== undefined) return { kind: 'new', name: name ?? '', phoneText: phone ?? '' };
  return null;
};

export default BookingLayout;
