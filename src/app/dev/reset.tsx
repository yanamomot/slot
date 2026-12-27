import { Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect, useEffectEvent, useState } from 'react';
import { View } from 'react-native';

import { useData } from '@/data/store';
import { writeSavedChange } from '@/features/settings/savedChange';
import { useTheme } from '@/theme/theme';
import { Text } from '@/ui/Text';

// Dev only: the Maestro flows open slot://dev/reset, so each one starts from the demo day
// whatever the flow before it changed (.maestro/common/launch.yaml). The reset writes to the database
// first, so the screen says when it is done: a flow that went on earlier would tap a screen about to change.
// slot://dev/reset?empty=1 empties the clinic instead, for a look at the first start (13.1).
const ResetScreen = () => {
  const { empty } = useLocalSearchParams<{ empty?: string }>();
  const { resetDemo } = useData();
  const { colors, space } = useTheme();
  const [done, setDone] = useState(false);
  // Once per visit of the route, not again when the data it resets draws the screen anew.
  const reset = useEffectEvent(() => resetDemo(empty === '1'));
  useEffect(() => {
    writeSavedChange(null);
    void reset().then(setDone);
  }, []);
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: space.lg, backgroundColor: colors.bg }}>
      <Text weight="bold">{done ? 'Demo data reset' : 'Resetting demo data'}</Text>
    </View>
  );
};

const ResetRoute = () => (__DEV__ ? <ResetScreen /> : <Redirect href="/" />);

export default ResetRoute;
