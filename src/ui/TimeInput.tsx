import { useEffect, useEffectEvent, useState } from 'react';
import { TextInput, View } from 'react-native';

import { clockMaskRest, readClock, typeClock } from '@/format/clock';
import { useAnnounce } from '@/hooks/useAnnounce';
import { useTheme } from '@/theme/theme';

import { allowKeys, DIGIT_KEYS } from './keyFilter';
import { MaskRest } from './MaskRest';
import { ring } from './ring';

const CLOCK_LENGTH = '00:00'.length;
const IMPOSSIBLE = 'Такого часу немає';
/** Why a save waits while a time field is unfinished (see onUnfinished). */
export const UNFINISHED_TIME = 'Допишіть час';

export type TimeInputProps = {
  /** "HH:MM": the time it holds. */
  time: string;
  /** "Пн з", "Час": what TalkBack reads before the time. */
  accessibilityLabel: string;
  /** Wrong next to the others (the end is not after the start): a red border until it is fixed. */
  invalid?: boolean;
  /** Called with each whole time that exists as she types it. */
  onChange: (time: string) => void;
  /** Called when the field starts or stops holding a time that is not whole yet or does not exist, so the
   * screen can stop a save that would keep the old time while the field shows another. Only the focused
   * field can be unfinished, so one flag per screen is enough. */
  onUnfinished?: (unfinished: boolean) => void;
  /** normal in a row of times (hours, breaks, a closure); large alone on a screen (the time of a visit). */
  size?: 'normal' | 'large';
};

/**
 * A time typed on the digit keypad, "__:__" filling as she types and the colon put in by itself (4.2,
 * 10.2, 11.1). A focus selects the time, so the first digit starts a new one. Only a whole time that
 * exists is passed on; a time that does not ("25:00") turns the border red, and leaving the field
 * brings back the time it holds, so the field always shows what is kept.
 */
export const TimeInput = ({
  time,
  accessibilityLabel,
  invalid = false,
  onChange,
  onUnfinished,
  size = 'normal',
}: TimeInputProps) => {
  const { colors, font, size: sizes, radius, space } = useTheme();
  const [typed, setTyped] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);
  // A time changed from outside (a break removed, so this row now holds another one) is shown instead
  // of what was typed: the field never shows one time while it holds another.
  const [held, setHeld] = useState(time);
  if (held !== time) {
    setHeld(time);
    setTyped(null);
  }
  const unfinished = typed !== null && readClock(typed) === null;
  // Only this field's own unfinished time is reported, and taken back when it ends or the field goes
  // away: another field leaving must not let a save through.
  const report = useEffectEvent((value: boolean) => onUnfinished?.(value));
  useEffect(() => {
    if (!unfinished) return undefined;
    report(true);
    return () => report(false);
  }, [unfinished]);
  const shown = typed ?? time;
  const impossible = typed !== null && typed.length === CLOCK_LENGTH && readClock(typed) === null;
  useAnnounce(impossible ? IMPOSSIBLE : null);
  const wrong = invalid || impossible;
  const large = size === 'large';
  const variant = large ? 'time' : 'emphasis';

  return (
    <View style={{ flex: large ? undefined : 1 }}>
      <TextInput
        accessibilityLabel={`${accessibilityLabel}${wrong ? `, ${impossible ? IMPOSSIBLE.toLowerCase() : 'неправильний час'}` : ''}`}
        value={shown}
        onChangeText={(text) => {
          const next = typeClock(text, shown);
          setTyped(next);
          const whole = readClock(next);
          if (whole !== null) onChange(whole);
        }}
        keyboardType="number-pad"
        maxLength={CLOCK_LENGTH}
        selectTextOnFocus
        onFocus={(event) => {
          setFocused(true);
          allowKeys(event, DIGIT_KEYS);
        }}
        onBlur={() => {
          setFocused(false);
          setTyped(null);
        }}
        style={{
          minHeight: large ? sizes.controlLarge : sizes.control,
          paddingHorizontal: space.md,
          borderRadius: radius.md,
          backgroundColor: colors.surface,
          ...ring(focused || wrong, wrong ? colors.dangerText : colors.primaryRing, colors.borderInput),
          color: colors.text,
          fontFamily: font.family,
          fontWeight: font.weight.bold,
          fontSize: font.size[variant],
          fontVariant: ['tabular-nums'],
        }}
      />
      <MaskRest
        value={shown}
        rest={clockMaskRest(shown)}
        inset={space.md + space.hairline}
        variant={variant}
        weight="bold"
        tabular
      />
    </View>
  );
};
