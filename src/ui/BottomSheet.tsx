import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useReducedMotion } from '@/hooks/useReducedMotion';
import { useTheme } from '@/theme/theme';

import { Text } from './Text';

export type BottomSheetProps = {
  visible: boolean;
  /** Called by the Android back button and a tap on the dimmed screen. */
  onClose: () => void;
  title: string;
  subtitle?: string;
  /** The actions, from the main one down. */
  children: ReactNode;
};

/** A question at the bottom of the screen over a dimmed page; every sharp action asks through it. */
export const BottomSheet = ({ visible, onClose, title, subtitle, children }: BottomSheetProps) => {
  const { colors, radius, space } = useTheme();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType={reducedMotion ? 'none' : 'fade'}
      onRequestClose={onClose}
    >
      {/* The top padding keeps a tall sheet under the status bar; the sheet shrinks and its body scrolls. */}
      <View style={{ flex: 1, justifyContent: 'flex-end', paddingTop: insets.top }}>
        <Pressable
          accessible={false}
          onPress={onClose}
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }]}
        />
        <View
          accessibilityViewIsModal
          style={{
            flexShrink: 1,
            backgroundColor: colors.surface,
            borderTopLeftRadius: radius.xl,
            borderTopRightRadius: radius.xl,
            paddingTop: space.xl,
            paddingHorizontal: space.lg,
            paddingBottom: space.xl + insets.bottom,
            gap: space.md,
          }}
        >
          <Text variant="title" accessibilityRole="header">
            {title}
          </Text>
          <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ gap: space.md }}>
            {subtitle !== undefined && <Text color="textMuted">{subtitle}</Text>}
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};
