import type { ConfigContext, ExpoConfig } from 'expo/config';

import { palettes } from './src/theme/tokens.ts';

// The clinic's name and artwork are private. They come from a git-ignored .env.local, or from EAS
// environment variables on a build (the artwork as file variables, one per file): APP_NAME and the
// four BRAND_* paths below. Without them the app builds with the neutral assets in ./assets.
const BRAND_FILES = {
  icon: process.env.BRAND_ICON,
  adaptiveForeground: process.env.BRAND_ADAPTIVE_FOREGROUND,
  adaptiveMonochrome: process.env.BRAND_ADAPTIVE_MONOCHROME,
  splash: process.env.BRAND_SPLASH,
};
const brandCount = Object.values(BRAND_FILES).filter((path) => path !== undefined).length;
if (brandCount !== 0 && brandCount !== Object.keys(BRAND_FILES).length) {
  // Half a brand would ship the clinic's icon with a neutral splash, or the other way round.
  throw new Error('Set all four BRAND_* variables or none of them');
}

const asset = (branded: string | undefined, neutralFile: string): string => branded ?? `./assets/images/${neutralFile}`;

const projectIdOf = (config: ConfigContext['config']): string => {
  const eas: unknown = config.extra?.eas;
  const id = typeof eas === 'object' && eas !== null && 'projectId' in eas ? eas.projectId : undefined;
  if (typeof id !== 'string') throw new Error('app.json has no extra.eas.projectId');
  return id;
};

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: process.env.APP_NAME ?? 'slot',
  slug: config.slug ?? 'slot',
  icon: asset(BRAND_FILES.icon, 'icon.png'),
  // EAS Update (specification: updates). A build takes updates only while its native part is the one
  // they were made for; a native change needs a new APK. The update is fetched at launch in the
  // background and applied at the next launch.
  runtimeVersion: { policy: 'fingerprint' },
  updates: {
    url: `https://u.expo.dev/${projectIdOf(config)}`,
    checkAutomatically: 'ON_LOAD',
    fallbackToCacheTimeout: 0,
  },
  android: {
    ...config.android,
    adaptiveIcon: {
      backgroundColor: palettes.light.surface,
      foregroundImage: asset(BRAND_FILES.adaptiveForeground, 'android-icon-foreground.png'),
      monochromeImage: asset(BRAND_FILES.adaptiveMonochrome, 'android-icon-monochrome.png'),
    },
  },
  plugins: [
    ...(config.plugins ?? []),
    [
      'expo-splash-screen',
      {
        image: asset(BRAND_FILES.splash, 'splash-icon.png'),
        imageWidth: 200,
        backgroundColor: palettes.light.bg,
        dark: { image: asset(BRAND_FILES.splash, 'splash-icon.png'), backgroundColor: palettes.dark.bg },
      },
    ],
  ],
});
