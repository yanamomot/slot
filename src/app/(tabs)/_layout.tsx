import { Tabs } from 'expo-router';
import { Calendar, Search, Settings, type LucideIcon } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { UNDO_TOAST_SEC } from '@/config';
import { useData } from '@/data/store';

import { useTheme } from '@/theme/theme';
import { Text } from '@/ui/Text';
import { UndoToast } from '@/ui/UndoToast';

const TABS: readonly { name: string; title: string; Icon: LucideIcon }[] = [
  { name: 'index', title: 'Календар', Icon: Calendar },
  { name: 'search', title: 'Пошук', Icon: Search },
  { name: 'settings', title: 'Налаштування', Icon: Settings },
];

// Bottom tabs as in the prototype: surface bar with a top border, 60 high items,
// the active tab in the primary text colour and bold.
const TabsLayout = () => {
  const { colors, size, space } = useTheme();
  const insets = useSafeAreaInsets();
  const { undoOffer, dismissUndo } = useData();
  const tabBarHeight = size.tabBar + space.sm + space.lg + insets.bottom;

  return (
    <View style={{ flex: 1 }}>
      <Tabs
        screenOptions={{
          headerShown: false,
          sceneStyle: { backgroundColor: colors.bg },
          tabBarActiveTintColor: colors.primaryText,
          tabBarInactiveTintColor: colors.textMuted,
          tabBarStyle: {
            backgroundColor: colors.surface,
            borderTopColor: colors.border,
            borderTopWidth: space.hairline,
            height: tabBarHeight,
            paddingTop: space.sm,
            paddingBottom: space.lg + insets.bottom,
            paddingHorizontal: space.sm,
          },
          tabBarItemStyle: { height: size.tabBar, gap: space.xs },
          // No ripple and no shade: the tab turning teal and bold is the feedback (the default ripple read as a black blot).
          // The tab bar hands its button a ripple; it is left out. The ref is typed for a View, not a
          // Pressable, and the tab bar does not need it.
          tabBarButton: ({ ref: _viewRef, android_ripple: _ripple, ...props }) => <Pressable {...props} />,
        }}
      >
        {TABS.map(({ name, title, Icon }) => (
          <Tabs.Screen
            key={name}
            name={name}
            options={{
              title,
              tabBarIcon: ({ color }) => <Icon size={size.icon} color={color} />,
              tabBarLabel: ({ focused }) => (
                <Text
                  variant="caption"
                  weight={focused ? 'bold' : 'semibold'}
                  color={focused ? 'primaryText' : 'textMuted'}
                  numberOfLines={1}
                  // A large system font shrinks only the label that would not fit, instead of cutting it.
                  adjustsFontSizeToFit
                >
                  {title}
                </Text>
              ),
            }}
          />
        ))}
      </Tabs>
      {undoOffer && (
        // Over the content, right above the tab bar (5.5); a new offer restarts its time.
        <View style={{ position: 'absolute', left: space.lg, right: space.lg, bottom: tabBarHeight + space.sm }}>
          <UndoToast
            key={undoOffer.key}
            text={undoOffer.text}
            detail={undoOffer.detail}
            seconds={UNDO_TOAST_SEC}
            onUndo={undoOffer.undo}
            onEnd={dismissUndo}
          />
        </View>
      )}
    </View>
  );
};

export default TabsLayout;
