import { Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect, useEffectEvent } from 'react';
import { View } from 'react-native';

import { HINT_KEYS, markHint } from '@/features/hints/useHint';
import { useTheme } from '@/theme/theme';
import { Text } from '@/ui/Text';

// Dev only: slot://dev/hints?seen=1 marks the one-time hints seen, so the Maestro flows meet the screens
// without them (.maestro/common/launch.yaml); ?seen=0 brings them back for a manual check. A screen open
// under this one reads the mark when it opens next.
const HintsScreen = () => {
  const { seen } = useLocalSearchParams<{ seen?: string }>();
  const { colors, space } = useTheme();
  const wanted = seen !== '0';
  // The marks are written synchronously, right after this screen first draws.
  const apply = useEffectEvent(() => {
    for (const key of HINT_KEYS) markHint(key, wanted);
  });
  useEffect(() => apply(), [wanted]);
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: space.lg, backgroundColor: colors.bg }}>
      <Text weight="bold">{wanted ? 'Hints seen' : 'Hints reset'}</Text>
    </View>
  );
};

const HintsRoute = () => (__DEV__ ? <HintsScreen /> : <Redirect href="/" />);

export default HintsRoute;
