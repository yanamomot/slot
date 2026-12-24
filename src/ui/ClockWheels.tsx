import { WHEEL_STEP_MIN } from '@/config';
import { HOURS_PER_DAY, MINUTES_PER_HOUR } from '@/format/date';

import { Text } from './Text';
import { Wheel } from './Wheel';
import { WheelCard } from './WheelCard';

const twoDigits = (value: number): string => String(value).padStart(2, '0');
export const CLOCK_HOURS = Array.from({ length: HOURS_PER_DAY }, (_, hour) => twoDigits(hour));
export const CLOCK_MINUTES = Array.from({ length: MINUTES_PER_HOUR / WHEEL_STEP_MIN }, (_, step) =>
  twoDigits(step * WHEEL_STEP_MIN),
);

export type ClockWheelsProps = {
  /** "HH:MM" with minutes on the wheel's step. */
  value: string;
  onChange: (value: string) => void;
};

/** A wall-clock time on two wheels, "08 : 30" (4.2, 10.2, 11.1). */
export const ClockWheels = ({ value, onChange }: ClockWheelsProps) => {
  const [hour, minute] = value.split(':');
  if (hour === undefined || minute === undefined) {
    throw new Error(`Bad time ${value}`);
  }
  return (
    <WheelCard>
      <Wheel
        values={CLOCK_HOURS}
        value={hour}
        onChange={(next) => onChange(`${next}:${minute}`)}
        accessibilityLabel="Година"
      />
      <Text variant="time">:</Text>
      <Wheel
        values={CLOCK_MINUTES}
        value={minute}
        onChange={(next) => onChange(`${hour}:${next}`)}
        accessibilityLabel="Хвилини"
      />
    </WheelCard>
  );
};
