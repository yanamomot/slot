import InputFilter from '@modules/input-filter/src/InputFilterModule';
import { useRef, useState, type ComponentProps } from 'react';
import { findNodeHandle, StyleSheet, TextInput, View, type TextInputInstance, type TextInputProps } from 'react-native';

import { phoneMaskRest, phoneMaxLength } from '@/format/phone';
import { spokenText } from '@/format/text';
import { useAnnounce } from '@/hooks/useAnnounce';
import { useTheme } from '@/theme/theme';

import { ring } from './ring';
import { Text } from './Text';

// The keys a phone field and a number field take.
const PHONE_KEYS = '0123456789+';
const DIGIT_KEYS = '0123456789';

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
  /** Whole numbers (a price): the digit keypad, and only digits from the keys. Give it a maxLength. */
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

  const allowed = phone ? PHONE_KEYS : numeric ? DIGIT_KEYS : null;
  const maskRest = phone && !grey ? phoneMaskRest(value) : '';
  // The keys the field takes are filtered natively, before a key is drawn: a controlled input would
  // show a dash for a moment and only then drop it. The filter is set on focus, when the native field
  // surely exists (right after a mount it may not yet) and always before the first key.
  const input = useRef<TextInputInstance | null>(null);
  const filterKeys = () => {
    const tag = input.current === null ? null : findNodeHandle(input.current);
    if (allowed === null || tag === null || tag === undefined) return;
    InputFilter.allowOnly(tag, allowed).catch((error: unknown) => {
      // The field still works and JavaScript still tidies what she types, so only Sentry hears of it.
      console.error('Could not filter the keys of a field', error);
    });
  };

  return (
    <View style={{ gap: space.sm }}>
      <Text variant="caption" weight="semibold" color="textMuted">
        {label}
      </Text>
      <View>
        <TextInput
          ref={(node) => {
            input.current = node;
            if (typeof ref === 'function') ref(node);
            else if (ref) ref.current = node;
          }}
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
          maxLength={maxLength ?? (phone ? phoneMaxLength(value) : undefined)}
          onFocus={() => {
            setFocused(true);
            filterKeys();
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
        {maskRest !== '' && (
          // Over the field and not read out: the typed digits are left invisible, so the rest of the mask
          // starts where they end.
          <View
            pointerEvents="none"
            importantForAccessibility="no-hide-descendants"
            style={[
              StyleSheet.absoluteFill,
              { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg + space.hairline },
            ]}
          >
            <Text variant="title" weight="semibold" numberOfLines={1} style={{ opacity: 0 }}>
              {value}
            </Text>
            <Text variant="title" weight="semibold" color="textMuted" numberOfLines={1}>
              {maskRest}
            </Text>
          </View>
        )}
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
