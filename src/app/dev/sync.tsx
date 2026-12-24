import { Redirect } from 'expo-router';
import { useEffect, useEffectEvent, useState } from 'react';
import { View } from 'react-native';

import type { PushResult } from '@/data/cloud/push';
import { useData } from '@/data/store';
import { useTheme } from '@/theme/theme';
import { Text } from '@/ui/Text';

const describe = (result: PushResult): string =>
  result.kind === 'done'
    ? `Sync done: ${result.sent} sent, ${result.rejected} rejected`
    : `Sync stopped: ${result.kind}`;

// Dev only: slot://dev/sync sends the local queue to the cloud once, so a manual check on the emulator
// can see the rows arrive in slot-test before the automatic triggers exist.
const SyncScreen = () => {
  const { pushToCloud } = useData();
  const { colors, space } = useTheme();
  const [status, setStatus] = useState('Syncing');
  // Once per visit of the route, not again when the stamps it writes draw the screen anew.
  const push = useEffectEvent(pushToCloud);
  useEffect(() => {
    push().then(
      (result) => setStatus(describe(result)),
      (error: unknown) => setStatus(`Sync failed: ${error instanceof Error ? error.message : String(error)}`),
    );
  }, []);
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: space.lg, backgroundColor: colors.bg }}>
      <Text weight="bold">{status}</Text>
    </View>
  );
};

const SyncRoute = () => (__DEV__ ? <SyncScreen /> : <Redirect href="/" />);

export default SyncRoute;
