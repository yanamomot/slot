/**
 * Approved design tokens. The prototype is built on them.
 * No colour, size, radius or spacing in app code outside this file.
 * Both palettes share the same names; screens read values through useTheme().
 * Contrast of text and icon pairs is checked by __tests__/contrast.test.ts.
 */

const light = {
  bg: '#F5F6F4',
  surface: '#FFFFFF',
  surfaceMuted: '#EEF0EE',
  border: '#E3E6E3', // card and button borders, progress tracks
  borderInput: '#8A938F', // input border, at least 3:1
  disabled: '#B8C1BD', // ONLY non-interactive disabled items (crossed-out days off)
  text: '#1C1F1E',
  textMuted: '#454E4A', // the only secondary text colour; also neighbour values on wheels
  primary: '#0F766E', // buttons, selected state
  primaryText: '#0F766E', // teal text and links
  primaryRing: '#0F766E', // border of the selected item
  onPrimary: '#FFFFFF',
  primarySoft: '#E6F2F0', // small soft buttons and selected states, never large backgrounds
  primaryBorder: '#9CCBC4',
  linkLine: '#9CCBC4', // the line under a name that opens a visit (7.1)
  inverseSurface: '#1C1F1E', // undo toast, one-time hint
  onInverse: '#FFFFFF',
  inverseAccent: '#7DD3C0',
  danger: '#B42318',
  dangerText: '#B42318',
  dangerSoft: '#FCE8E6',
  dangerBorder: '#F3B4AD',
  warningSoft: '#FFF6E0',
  warningBorder: '#F2D58A',
  warningText: '#5C4300', // every warning and the "did not answer" mark
  success: '#15803D', // "on the line", incoming call icon
  successSoft: '#E3F6EC',
  successHalo: 'rgba(21,128,61,0.2)', // the ring round the "on the line" dot; decorative, no contrast
  scrim: 'rgba(28,31,30,0.55)',
  hintScrim: 'rgba(28,31,30,0.35)', // under a one-time hint (14.1–14.3): the screen stays readable
  pressed: 'rgba(28,31,30,0.14)', // laid over a button or a card while a finger is on it
} as const;

export type ColorToken = keyof typeof light;
export type Palette = Readonly<Record<ColorToken, string>>;

const dark: Palette = {
  bg: '#121514',
  surface: '#1C2120',
  surfaceMuted: '#242A28',
  border: '#2E3533',
  borderInput: '#7D8985',
  disabled: '#55605C',
  text: '#ECEFEE',
  textMuted: '#B7C0BC',
  primary: '#0F766E', // the button is the same in both themes
  primaryText: '#5EEAD4',
  primaryRing: '#2DD4BF',
  onPrimary: '#FFFFFF',
  primarySoft: '#133B37',
  primaryBorder: '#1F5F58',
  linkLine: '#2DD4BF', // primaryBorder is too faint under a name here; the dark prototype has no underline
  inverseSurface: '#2E3533',
  onInverse: '#FFFFFF',
  inverseAccent: '#5EEAD4',
  danger: '#B42318',
  dangerText: '#FF8A80',
  dangerSoft: '#3D1B19',
  dangerBorder: '#6B2A25',
  warningSoft: '#3A2E10',
  warningBorder: '#6B5420',
  warningText: '#F5D38A',
  success: '#4ADE80',
  successSoft: '#163A28',
  successHalo: 'rgba(74,222,128,0.25)',
  scrim: 'rgba(0,0,0,0.65)',
  hintScrim: 'rgba(0,0,0,0.42)',
  pressed: 'rgba(255,255,255,0.12)', // lighter, not darker: a dark shade would not show here
};

export const palettes: Readonly<Record<ColorScheme, Palette>> = { light, dark };
export type ColorScheme = 'light' | 'dark';

/** Room colours are data, not interface tokens: a room stores one of these keys. */
export type RoomColor = {
  readonly dot: string;
  readonly chipBg: string;
  readonly chipText: string;
};
export type RoomColorKey = 'blue' | 'purple' | 'teal' | 'orange' | 'pink' | 'green';

export const roomPalettes: Readonly<Record<ColorScheme, Readonly<Record<RoomColorKey, RoomColor>>>> = {
  light: {
    blue: { dot: '#1D4ED8', chipBg: '#E3EAFB', chipText: '#1E3A8A' },
    purple: { dot: '#7E22CE', chipBg: '#F1E6FA', chipText: '#581C87' },
    teal: { dot: '#0F766E', chipBg: '#DDF3EF', chipText: '#115E59' },
    orange: { dot: '#C2410C', chipBg: '#FDEBDD', chipText: '#9A3412' },
    pink: { dot: '#BE185D', chipBg: '#FBE4EA', chipText: '#9F1239' },
    green: { dot: '#4D7C0F', chipBg: '#E8F3D6', chipText: '#3F6212' },
  },
  dark: {
    blue: { dot: '#6B93F5', chipBg: '#1E2A4A', chipText: '#A9C1FF' },
    purple: { dot: '#B77CF0', chipBg: '#33204A', chipText: '#D9B8F5' },
    teal: { dot: '#2DD4BF', chipBg: '#123A36', chipText: '#8EE8DA' },
    orange: { dot: '#FB923C', chipBg: '#3D2414', chipText: '#FDBA8C' },
    pink: { dot: '#F472B6', chipBg: '#3D1A2C', chipText: '#F9A8D4' },
    green: { dot: '#84CC16', chipBg: '#24331A', chipText: '#BEF264' },
  },
};

export const font = {
  family: 'Inter',
  size: { caption: 16, body: 18, emphasis: 20, title: 24, time: 28 },
  weight: { regular: '400', semibold: '600', bold: '700' }, // 700 only for times and screen titles
  lineHeight: { tight: 1.2, body: 1.5 }, // a multiplier: in React Native lineHeight = size × multiplier
  letterSpacing: { caps: 0.04 }, // em, for short all-caps labels (the "ЗАРАЗ" badge): letterSpacing = size × value
} as const;

export const space = {
  hairline: 1,
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;
export const radius = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  full: 999,
} as const;
/** Heights: 52 button, input, list row; 60 main button, bottom tabs, day cell;
 * 44 the round call button beside a name, which keeps a 52 touch area through hitSlop.
 * Icons: 20 beside 16–18 px text, 24 in buttons, headers and tabs. */
export const size = {
  control: 52,
  controlCompact: 44,
  controlLarge: 60,
  tabBar: 60,
  dayCell: 60,
  iconSmall: 20,
  icon: 24,
  doneMark: 96, // the round check of "Записано!" (2.6)
  strokeBold: 3, // a check mark inside a small filled circle (service card 2.3)
  roomDot: 14, // the room colour before a procedure in settings (9.1)
  swatch: 40, // a colour to pick for a room (10.1); its touch area comes from hitSlop
  appMark: 64, // the app's mark above the sign-in title (1.1)
  appMarkIcon: 34, // the calendar inside it
  hintArrow: 18, // the square turned 45° that points from a one-time hint at its button (14.1)
} as const;
/** Touch area of anything tappable. A smaller visible element (icon, 40 px colour dot) gets hitSlop. */
export const minHitArea = 52;
export const shadow = { soft: '0 1px 3px rgba(0,0,0,0.06)' } as const;
