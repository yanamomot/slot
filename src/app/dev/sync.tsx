import { Redirect } from 'expo-router';
import { useEffect, useEffectEvent, useState } from 'react';
import { View } from 'react-native';

import type { SyncOutcome } from '@/data/cloud/sync';
import { useData } from '@/data/store';
import { useTheme } from '@/theme/theme';
import { Text } from '@/ui/Text';

const describe = (outcome: SyncOutcome): string => {
  if (outcome.kind === 'done') {
    return `Sync done: ${outcome.sent} sent, ${outcome.rejected} rejected, ${outcome.pulled} pulled`;
  }
  return outcome.kind === 'invalid' ? `Sync stopped: invalid, ${outcome.message}` : `Sync stopped: ${outcome.kind}`;
};

// Dev only: slot://dev/sync runs one sync (send the queue, take the cloud's changes), so a manual check
// on the emulator can watch rows go to slot-test and come back.
const SyncScreen = () => {
  const { syncWithCloud } = useData();
  const { colors, space } = useTheme();
  const [status, setStatus] = useState('Syncing');
  // Once per visit of the route, not again when the stamps it writes draw the screen anew.
  const sync = useEffectEvent(syncWithCloud);
  useEffect(() => {
    sync().then(
      (outcome) => setStatus(describe(outcome)),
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
