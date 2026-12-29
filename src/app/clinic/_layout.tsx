import { ChangeProvider } from '@/features/settings/change';
import { ScreenStack } from '@/features/navigation/ScreenStack';

// The editors of the settings (rows 9–11) and the screen that moves the visits a change leaves
// outside the schedule; the pending change lives here, above them.
const ClinicLayout = () => (
  <ChangeProvider>
    <ScreenStack />
  </ChangeProvider>
);

export default ClinicLayout;
