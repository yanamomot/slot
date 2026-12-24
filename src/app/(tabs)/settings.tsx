import { Link } from 'expo-router';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme/theme';
import { Text } from '@/ui/Text';

// Placeholder of the settings screen (9.1), built later in stage 3.
// In development builds it also links to the UI kit.
const SettingsScreen = () => {
  const { space, size } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View style={{ flex: 1, padding: space.lg, paddingTop: insets.top + space.lg, gap: space.lg }}>
      <Text variant="title">Налаштування</Text>
      {__DEV__ && (
        <Link href="/dev/ui-kit" asChild>
          <Pressable style={{ minHeight: size.control, justifyContent: 'center' }}>
            <Text weight="semibold" color="primaryText">
              UI kit (dev only)
            </Text>
          </Pressable>
        </Link>
      )}
    </View>
  );
};

export default SettingsScreen;
