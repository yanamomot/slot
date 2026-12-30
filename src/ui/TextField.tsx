import { useState, type ComponentProps } from 'react';
import { TextInput, View, type TextInputProps } from 'react-native';

import { phoneMaskRest, phoneMaxLength } from '@/format/phone';
import { spokenText } from '@/format/text';
import { useAnnounce } from '@/hooks/useAnnounce';
import { useTheme } from '@/theme/theme';

import { allowKeys, DIGIT_KEYS, PHONE_KEYS } from './keyFilter';
import { MaskRest } from './MaskRest';
import { ring } from './ring';
import { Text } from './Text';

export type TextFieldProps = {
  label: string;
  /** What TalkBack reads when the label alone repeats another field's ("Доповнення 1: назва"). */
  accessibilityLabel?: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  /** A phone number: larger digits, the phone keypad, only digits and a plus from the keys, and the
   * rest of the number to type shown in the field ("067 12_ __ __"). */
  phone?: boolean;
  /** Whole numbers (a price): the digit keypad, only digits from the keys, all of it selected on focus.
   * Give it a maxLength. */
  numeric?: boolean;
  /** words for a person's name (the default), sentences for a procedure or a room. */
  capitalize?: 'words' | 'sentences';
  /** Filled in by the app (the number of a call): a grey field until it gets focus. */
  prefilled?: boolean;
  /** Shown under the field in the teal of a confirmation ("✓ Уже є в записах"). */
  note?: string;
  /** Shown under the field in red; it replaces the note. */
  error?: string;
  autoFocus?: boolean;
  /** The most characters it takes; a phone field stops at a whole number by itself. */
  maxLength?: number;
  ref?: ComponentProps<typeof TextInput>['ref'];
  onBlur?: TextInputProps['onBlur'];
};

/** A labelled input: the name and the phone of a patient, and every other typed value. */
export const TextField = ({
  label,
  accessibilityLabel,
  value,
  onChangeText,
  placeholder,
  phone = false,
  numeric = false,
  capitalize = 'words',
  prefilled = false,
  note,
  error,
  autoFocus,
  maxLength,
  ref,
  onBlur,
}: TextFieldProps) => {
  const { colors, font, size, radius, space } = useTheme();
  const [focused, setFocused] = useState(false);
  const fontSize = phone ? font.size.title : font.size.emphasis;
  const grey = prefilled && !focused;
  // The note too: «✓ Уже є в записах» appears while the focus is still in the field.
  useAnnounce(error ?? (note === undefined ? null : spokenText(note)));

  const maskRest = phone && !grey ? phoneMaskRest(value) : '';
  const allowed = phone ? PHONE_KEYS : numeric ? DIGIT_KEYS : null;

  return (
    <View style={{ gap: space.sm }}>
      <Text variant="caption" weight="semibold" color="textMuted">
        {label}
      </Text>
      <View>
        <TextInput
          ref={ref}
          accessibilityLabel={accessibilityLabel ?? label}
          value={value}
          onChangeText={onChangeText}
          // An empty phone field shows the whole mask instead.
          placeholder={maskRest === '' ? placeholder : undefined}
          placeholderTextColor={colors.textMuted}
          keyboardType={phone ? 'phone-pad' : numeric ? 'number-pad' : 'default'}
          autoCapitalize={phone || numeric ? 'none' : capitalize}
          autoCorrect={false}
          autoFocus={autoFocus}
          // A number is replaced, not added to: a field held full up to its maxLength would take no digit.
          selectTextOnFocus={numeric}
          maxLength={maxLength ?? (phone ? phoneMaxLength(value) : undefined)}
          onFocus={(event) => {
            setFocused(true);
            if (allowed !== null) allowKeys(event, allowed);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          style={{
            minHeight: size.controlLarge,
            paddingHorizontal: space.lg,
            borderRadius: radius.md,
            ...ring(
              focused,
              error !== undefined ? colors.dangerText : colors.primaryRing,
              error !== undefined ? colors.dangerText : grey ? colors.border : colors.borderInput,
            ),
            backgroundColor: grey ? colors.bg : colors.surface,
            color: colors.text,
            fontFamily: font.family,
            fontWeight: font.weight.semibold,
            fontSize,
          }}
        />
        <MaskRest value={value} rest={maskRest} inset={space.lg + space.hairline} variant="title" weight="semibold" />
      </View>
      {error !== undefined ? (
        <Text variant="caption" weight="semibold" color="dangerText">
          {error}
        </Text>
      ) : (
        note !== undefined && (
          <Text variant="caption" weight="semibold" color="primaryText" accessibilityLabel={spokenText(note)}>
            {note}
          </Text>
        )
      )}
    </View>
  );
};
