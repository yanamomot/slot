import { useData } from '@/data/store';
import { CloseDraftProvider } from '@/features/settings/closeDraft';
import { dayKeyOf } from '@/format/date';
import { ScreenStack } from '@/features/navigation/ScreenStack';

// "Закрити день або час" (11.1, 11.6) and its calendar (11.2) share what is being closed.
const CloseLayout = () => {
  const { now, rooms } = useData();
  return (
    <CloseDraftProvider today={dayKeyOf(now)} roomIds={rooms.filter(({ hidden }) => !hidden).map(({ id }) => id)}>
      <ScreenStack />
    </CloseDraftProvider>
  );
};

export default CloseLayout;
