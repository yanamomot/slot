import { Children, type ReactNode } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/theme/theme';

export type ButtonRowProps = {
  children: ReactNode;
};

/** Buttons side by side, each as wide as the others allow. When their labels do not fit on one
 * line (a large phone font), the buttons stack, so a label never breaks inside a word. */
export const ButtonRow = ({ children }: ButtonRowProps) => {
  const { space } = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
      {Children.toArray(children).map((child, index) => (
        // flexBasis 'auto' measures the label at full width, so a button that does not fit wraps first.
        <View key={index} style={{ flexGrow: 1, flexBasis: 'auto' }}>
          {child}
        </View>
      ))}
    </View>
  );
};
