import type { ConfigContext, ExpoConfig } from 'expo/config';

import { palettes } from './src/theme/tokens.ts';

// The clinic's name and artwork are private. They come from a git-ignored .env.local, or from EAS
// environment variables on a build: APP_NAME and BRANDING_DIR, a folder with icon.png,
// adaptive-foreground.png, adaptive-monochrome.png, splash-light.png and splash-dark.png (the mark
// for each theme, on no background). The folder is ignored by git but packed for EAS (.easignore).
// Without them the app builds with the neutral assets in ./assets.
const brandingDir = process.env.BRANDING_DIR;

const asset = (brandedFile: string, neutralFile: string): string =>
  brandingDir ? `${brandingDir}/${brandedFile}` : `./assets/images/${neutralFile}`;

const projectIdOf = (config: ConfigContext['config']): string => {
  const eas: unknown = config.extra?.eas;
  const id = typeof eas === 'object' && eas !== null && 'projectId' in eas ? eas.projectId : undefined;
  if (typeof id !== 'string') throw new Error('app.json has no extra.eas.projectId');
  return id;
};

// An EAS build without the Sentry DSN would ship with crash reports silently off (decision 10-updates 16).
if (process.env.EAS_BUILD === 'true' && !process.env.EXPO_PUBLIC_SENTRY_DSN) {
  throw new Error('EXPO_PUBLIC_SENTRY_DSN is missing from the EAS environment of this build');
}

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: process.env.APP_NAME ?? 'slot',
  slug: config.slug ?? 'slot',
  icon: asset('icon.png', 'icon.png'),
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
      foregroundImage: asset('adaptive-foreground.png', 'android-icon-foreground.png'),
      monochromeImage: asset('adaptive-monochrome.png', 'android-icon-monochrome.png'),
    },
  },
  plugins: [
    ...(config.plugins ?? []),
    [
      'expo-splash-screen',
      {
        image: asset('splash-light.png', 'splash-icon.png'),
        imageWidth: 200,
        backgroundColor: palettes.light.bg,
        dark: { image: asset('splash-dark.png', 'splash-icon.png'), backgroundColor: palettes.dark.bg },
      },
    ],
  ],
});
