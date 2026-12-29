import { RoomDraftProvider } from '@/features/settings/roomDraft';
import { ScreenStack } from '@/features/navigation/ScreenStack';

// A room (10.1, 10.3) and its hours (10.2, 10.4) share the room being edited.
const RoomLayout = () => (
  <RoomDraftProvider>
    <ScreenStack />
  </RoomDraftProvider>
);

export default RoomLayout;
