import { View } from 'react-native';

import { useTheme } from '@/theme/theme';

/** The space between the items of a FlashList, as its `ItemSeparatorComponent`: its content container
 * takes padding only, not `gap`. */
const Gap = ({ size }: { size: 'sm' | 'md' }) => {
  const { space } = useTheme();
  return <View style={{ height: space[size] }} />;
};

export const SmallListGap = () => <Gap size="sm" />;
export const MediumListGap = () => <Gap size="md" />;
