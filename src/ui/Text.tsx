import { Text as NativeText, type TextProps as NativeTextProps } from 'react-native';

import { useTheme } from '@/theme/theme';
import type { ColorToken, font } from '@/theme/tokens';

type Variant = keyof typeof font.size;
type Weight = keyof typeof font.weight;

// Times and screen titles are bold and set tight; running text gets the body line height.
const DEFAULT_WEIGHT: Record<Variant, Weight> = {
  caption: 'regular',
  body: 'regular',
  emphasis: 'semibold',
  title: 'bold',
  time: 'bold',
};
const LINE_HEIGHT: Record<Variant, keyof typeof font.lineHeight> = {
  caption: 'body',
  body: 'body',
  emphasis: 'tight',
  title: 'tight',
  time: 'tight',
};

export type TextProps = NativeTextProps & {
  variant?: Variant;
  weight?: Weight;
  color?: ColorToken;
};

/** Every text in the app: a step of the type scale, a weight and a colour role from the theme. */
export const Text = ({ variant = 'body', weight, color = 'text', style, ...rest }: TextProps) => {
  const { font, colors } = useTheme();
  const fontSize = font.size[variant];

  return (
    <NativeText
      {...rest}
      style={[
        {
          fontFamily: font.family,
          fontSize,
          fontWeight: font.weight[weight ?? DEFAULT_WEIGHT[variant]],
          lineHeight: Math.round(fontSize * font.lineHeight[LINE_HEIGHT[variant]]),
          color: colors[color],
        },
        style,
      ]}
    />
  );
};
