import { Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect, useEffectEvent, useState } from 'react';
import { View } from 'react-native';

import { useData } from '@/data/store';
import { writeSavedChange } from '@/features/settings/savedChange';
import { useTheme } from '@/theme/theme';
import { Text } from '@/ui/Text';

const TITLES = { running: 'Resetting demo data', done: 'Demo data reset', failed: 'Demo data reset failed' };

// Dev only: the Maestro flows open slot://dev/reset, so each one starts from the demo day
// whatever the flow before it changed (.maestro/common/launch.yaml). The reset writes to the database
// first, so the screen says when it is done: a flow that went on earlier would tap a screen about to change.
// slot://dev/reset?empty=1 empties the clinic instead, for a look at the first start (13.1).
const ResetScreen = () => {
  const { empty } = useLocalSearchParams<{ empty?: string }>();
  const { resetDemo } = useData();
  const { colors, space } = useTheme();
  const [state, setState] = useState<keyof typeof TITLES>('running');
  // Once per visit of the route, not again when the data it resets draws the screen anew.
  const reset = useEffectEvent(() => resetDemo(empty === '1'));
  useEffect(() => {
    writeSavedChange(null);
    reset().then(
      (done) => setState(done ? 'done' : 'failed'),
      (error: unknown) => {
        console.error('Could not reset the demo data', error);
        setState('failed');
      },
    );
  }, []);
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: space.lg, backgroundColor: colors.bg }}>
      <Text weight="bold">{TITLES[state]}</Text>
    </View>
  );
};

const ResetRoute = () => (__DEV__ ? <ResetScreen /> : <Redirect href="/" />);

export default ResetRoute;
