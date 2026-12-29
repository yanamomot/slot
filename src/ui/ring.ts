import { space } from '@/theme/tokens';

/**
 * The border of a control that is picked, focused or wrong: the border keeps one width in every state,
 * so nothing inside moves on a tap, and the stronger ring is an outline drawn outside it, which takes
 * no room in the layout.
 */
export const ring = (strong: boolean, color: string, idle: string) => ({
  borderWidth: space.hairline,
  borderColor: strong ? color : idle,
  outlineWidth: strong ? space.xxs - space.hairline : 0,
  outlineColor: color,
});
