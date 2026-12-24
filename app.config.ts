import type { ConfigContext, ExpoConfig } from 'expo/config';

import { palettes } from './src/theme/tokens.ts';

// The clinic's name and artwork are private. They come from a git-ignored
// .env.local (or EAS environment variables): APP_NAME and BRANDING_DIR, a folder
// with icon.png, adaptive-foreground.png, adaptive-monochrome.png and splash.png.
// Without them the app builds with the neutral assets in ./assets.
const brandingDir = process.env.BRANDING_DIR;

const asset = (brandedFile: string, neutralFile: string): string =>
  brandingDir ? `${brandingDir}/${brandedFile}` : `./assets/images/${neutralFile}`;

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: process.env.APP_NAME ?? 'slot',
  slug: config.slug ?? 'slot',
  icon: asset('icon.png', 'icon.png'),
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
        image: asset('splash.png', 'splash-icon.png'),
        imageWidth: 200,
        backgroundColor: palettes.light.bg,
        dark: { image: asset('splash.png', 'splash-icon.png'), backgroundColor: palettes.dark.bg },
      },
    ],
  ],
});
