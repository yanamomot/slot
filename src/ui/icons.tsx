// The Lucide icons the app draws, each imported from its own file. The package's main entry lists every
// Lucide icon, and Metro bundles all of them for one import from it; ESLint allows only type imports
// from there. A new icon is added here.

import { forwardRef } from 'react';
import Svg, { Path } from 'react-native-svg';
import type { LucideIcon, LucideProps } from 'lucide-react-native';

export type { LucideIcon } from 'lucide-react-native';
export { default as ArrowDownLeft } from 'lucide-react-native/icons/arrow-down-left';
export { default as ArrowLeftRight } from 'lucide-react-native/icons/arrow-left-right';
export { default as ArrowRight } from 'lucide-react-native/icons/arrow-right';
export { default as ArrowUpRight } from 'lucide-react-native/icons/arrow-up-right';
export { default as Calendar } from 'lucide-react-native/icons/calendar';
export { default as Check } from 'lucide-react-native/icons/check';
export { default as ChevronDown } from 'lucide-react-native/icons/chevron-down';
export { default as ChevronLeft } from 'lucide-react-native/icons/chevron-left';
export { default as ChevronRight } from 'lucide-react-native/icons/chevron-right';
export { default as ChevronUp } from 'lucide-react-native/icons/chevron-up';
export { default as Clock } from 'lucide-react-native/icons/clock';
export { default as Cloud } from 'lucide-react-native/icons/cloud';
export { default as CloudCheck } from 'lucide-react-native/icons/cloud-check';
export { default as Copy } from 'lucide-react-native/icons/copy';
export { default as Download } from 'lucide-react-native/icons/download';
export { default as Hourglass } from 'lucide-react-native/icons/hourglass';
export { default as Lock } from 'lucide-react-native/icons/lock';
export { default as Phone } from 'lucide-react-native/icons/phone';
export { default as Plus } from 'lucide-react-native/icons/plus';
export { default as RotateCcw } from 'lucide-react-native/icons/rotate-ccw';
export { default as Search } from 'lucide-react-native/icons/search';
export { default as Settings } from 'lucide-react-native/icons/settings';
export { default as Stethoscope } from 'lucide-react-native/icons/stethoscope';
export { default as TriangleAlert } from 'lucide-react-native/icons/triangle-alert';
export { default as User } from 'lucide-react-native/icons/user';
export { default as UserRound } from 'lucide-react-native/icons/user-round';
export { default as X } from 'lucide-react-native/icons/x';

/** The missed-call arrow of the prototype (3.1), which Lucide does not have: down, then back up. Drawn
 * with Lucide's defaults (24 grid, stroke 2, round ends), as Lucide's own factory sits in the main entry. */
export const MissedCall: LucideIcon = forwardRef<Svg, LucideProps>(
  ({ color = 'currentColor', size = 24, strokeWidth = 2, ...rest }, ref) => (
    <Svg
      ref={ref}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...rest}
    >
      <Path d="M6 7l8 8 4-4M18 11V7h-4" />
    </Svg>
  ),
);
MissedCall.displayName = 'MissedCall';
