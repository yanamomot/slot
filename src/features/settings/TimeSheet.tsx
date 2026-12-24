import type { ReactNode } from 'react';

import { BottomSheet } from '@/ui/BottomSheet';
import { Button } from '@/ui/Button';
import { ClockWheels } from '@/ui/ClockWheels';

export type TimeSheetProps = {
  visible: boolean;
  /** "Пн з", "Перерва до". */
  title: string;
  value: string;
  onChange: (value: string) => void;
  onClose: () => void;
  /** A second action under "Готово", such as making the day a day off. */
  extra?: ReactNode;
};

/** The wheels of one time of the hours or a closure (10.2, 11.1); the time changes as she turns them. */
export const TimeSheet = ({ visible, title, value, onChange, onClose, extra }: TimeSheetProps) => (
  <BottomSheet visible={visible} onClose={onClose} title={title}>
    <ClockWheels value={value} onChange={onChange} />
    <Button label="Готово" size="large" onPress={onClose} />
    {extra}
  </BottomSheet>
);
