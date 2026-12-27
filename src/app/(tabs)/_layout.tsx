import { Tabs } from 'expo-router';
import { Calendar, Search, Settings, type LucideIcon } from 'lucide-react-native';
import { Pressable, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useReopenNotify } from '@/features/settings/useReopenNotify';
import { useTheme } from '@/theme/theme';
import { Text } from '@/ui/Text';
import { tabBarHeight, tabItemHeight } from '@/ui/toastPlacement';

const TABS: readonly { name: string; title: string; Icon: LucideIcon }[] = [
  { name: 'index', title: 'Календар', Icon: Calendar },
  { name: 'search', title: 'Пошук', Icon: Search },
  { name: 'settings', title: 'Налаштування', Icon: Settings },
];

// Bottom tabs as in the prototype: surface bar with a top border, 60 high items,
// the active tab in the primary text colour and bold.
const TabsLayout = () => {
  const { colors, font, size, space } = useTheme();
  const { fontScale } = useWindowDimensions();
  const labelHeight = font.size.caption * font.lineHeight.body * fontScale;
  const insets = useSafeAreaInsets();
  useReopenNotify();

  return (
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
          height: tabBarHeight(size, space, insets.bottom, labelHeight),
          paddingTop: space.sm,
          paddingBottom: space.lg + insets.bottom,
          paddingHorizontal: space.sm,
        },
        tabBarItemStyle: { height: tabItemHeight(size, space, labelHeight), gap: space.xs },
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
  );
};

export default TabsLayout;
