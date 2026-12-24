import { Search, X } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { TextInput, View, type TextInputInstance } from 'react-native';

import { useTheme } from '@/theme/theme';

import { IconButton } from './IconButton';

export type SearchFieldProps = {
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
  /** What the field asks for, read aloud by TalkBack. */
  accessibilityLabel: string;
  autoFocus?: boolean;
};

/** The search input (8.1): a magnifier, the text and "×" that clears it in one tap. */
export const SearchField = ({ value, onChangeText, placeholder, accessibilityLabel, autoFocus }: SearchFieldProps) => {
  const { colors, font, size, radius, space } = useTheme();
  const [focused, setFocused] = useState(false);
  const input = useRef<TextInputInstance>(null);
  // After "×" the field keeps the keyboard, so the next search can be typed at once.
  const clear = () => {
    onChangeText('');
    input.current?.focus();
  };

  return (
    <View
      style={{
        minHeight: size.controlLarge,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.sm,
        paddingLeft: space.lg,
        paddingRight: space.xs,
        borderRadius: radius.md,
        borderWidth: focused ? space.xxs : space.hairline,
        borderColor: focused ? colors.primaryRing : colors.borderInput,
        backgroundColor: colors.surface,
      }}
    >
      <Search size={size.icon} color={colors.textMuted} />
      <TextInput
        ref={input}
        accessibilityLabel={accessibilityLabel}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        autoCapitalize="words"
        autoCorrect={false}
        autoFocus={autoFocus}
        returnKeyType="search"
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={{
          flex: 1,
          minHeight: size.control,
          color: colors.text,
          fontFamily: font.family,
          fontWeight: font.weight.semibold,
          fontSize: font.size.emphasis,
        }}
      />
      {value !== '' && <IconButton icon={X} variant="plain" accessibilityLabel="Очистити" onPress={clear} />}
    </View>
  );
};
