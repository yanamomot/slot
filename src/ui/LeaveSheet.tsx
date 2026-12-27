import { BottomSheet } from './BottomSheet';
import { Button } from './Button';

export type LeaveSheetProps = {
  visible: boolean;
  /** What would be lost. */
  subtitle: string;
  onLeave: () => void;
  onStay: () => void;
};

/** "Назад" on a form with something unsaved asks before dropping it. */
export const LeaveSheet = ({ visible, subtitle, onLeave, onStay }: LeaveSheetProps) => (
  <BottomSheet visible={visible} onClose={onStay} title="Вийти без збереження?" subtitle={subtitle}>
    <Button label="Так, вийти" variant="danger" size="large" onPress={onLeave} />
    <Button label="Ні, залишитися" variant="outline" size="large" onPress={onStay} />
  </BottomSheet>
);
