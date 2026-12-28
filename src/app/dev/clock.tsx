import { Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect, useEffectEvent } from 'react';
import { View } from 'react-native';

import { useClock } from '@/data/clock';
import { DEMO_NEXT_MORNING, DEMO_NOW } from '@/data/demoMoments';
import { useTheme } from '@/theme/theme';
import { Text } from '@/ui/Text';

// Dev only: slot://dev/clock?at=demo pins the clock to the demo moment, 15 December 2026 at 10:15, so the
// Maestro flows meet the day they were written for (.maestro/common/launch.yaml); ?at=next-morning moves it
// past midnight to the next morning (.maestro/next-day.yaml); ?at=real lets it run.
// The pin lives in memory, so a restarted app has the real clock again.
const ClockScreen = () => {
  const { at } = useLocalSearchParams<{ at?: string }>();
  const { pinned, pin } = useClock();
  const { colors, space } = useTheme();
  const wanted = at === 'demo' ? DEMO_NOW : at === 'next-morning' ? DEMO_NEXT_MORNING : null;
  const apply = useEffectEvent(() => pin(wanted));
  useEffect(() => apply(), [wanted]);
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: space.lg, backgroundColor: colors.bg }}>
      <Text weight="bold">{pinned === null ? 'Clock real' : 'Clock pinned'}</Text>
    </View>
  );
};

const ClockRoute = () => (__DEV__ ? <ClockScreen /> : <Redirect href="/" />);

export default ClockRoute;
