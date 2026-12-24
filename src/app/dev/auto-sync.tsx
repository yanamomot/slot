import { Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect, useEffectEvent } from 'react';
import { View } from 'react-native';

import { useSync } from '@/features/sync/SyncProvider';
import { useTheme } from '@/theme/theme';
import { Text } from '@/ui/Text';

// Dev only: slot://dev/auto-sync?on=1 lets the sync run by itself on the emulator for a manual check;
// ?on=0 switches it off again, so the Maestro flows never reach the cloud (SyncProvider).
const AutoSyncScreen = () => {
  const { on } = useLocalSearchParams<{ on?: string }>();
  const { autoSync, setAutoSync } = useSync();
  const { colors, space } = useTheme();
  const wanted = on === '1';
  const apply = useEffectEvent(() => setAutoSync(wanted));
  useEffect(() => apply(), [wanted]);
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: space.lg, backgroundColor: colors.bg }}>
      <Text weight="bold">{autoSync ? 'Auto sync on' : 'Auto sync off'}</Text>
    </View>
  );
};

const AutoSyncRoute = () => (__DEV__ ? <AutoSyncScreen /> : <Redirect href="/" />);

export default AutoSyncRoute;
