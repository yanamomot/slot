import { StyleSheet, View } from 'react-native';

import { Text, type TextProps } from './Text';

export type MaskRestProps = {
  /** What is typed: drawn invisible, so the rest starts where it ends. */
  value: string;
  /** The rest of the mask ("_ __ __"); nothing is drawn when it is empty. */
  rest: string;
  /** The input's own padding plus its border. */
  inset: number;
  variant: NonNullable<TextProps['variant']>;
  weight: NonNullable<TextProps['weight']>;
  /** Digits of one width, as the input draws them. */
  tabular?: boolean;
};

/** The rest of a mask drawn over a text input as she types ("067 12_ __ __"); not read out. Put it after
 * the input, in one View with it. */
export const MaskRest = ({ value, rest, inset, variant, weight, tabular = false }: MaskRestProps) =>
  rest === '' ? null : (
    <View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      style={[StyleSheet.absoluteFill, { flexDirection: 'row', alignItems: 'center', paddingHorizontal: inset }]}
    >
      <Text
        variant={variant}
        weight={weight}
        numberOfLines={1}
        style={{ opacity: 0, fontVariant: tabular ? ['tabular-nums'] : undefined }}
      >
        {value}
      </Text>
      <Text variant={variant} weight={weight} color="textMuted" numberOfLines={1}>
        {rest}
      </Text>
    </View>
  );
