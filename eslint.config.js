// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

// Colours live only in src/theme/tokens.ts; everything else reads them through useTheme().
const COLOR_LITERAL = '/#[0-9a-fA-F]{3,8}\\b|\\b(rgb|rgba|hsl|hsla)\\(/';
const colorMessage = 'No colour literals outside src/theme: take the colour from useTheme().';

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', 'android/*', 'ios/*', '.expo/*', '.runs/*'],
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/theme/**'],
    rules: {
      'no-restricted-syntax': [
        'error',
        { selector: `Literal[value=${COLOR_LITERAL}]`, message: colorMessage },
        { selector: `TemplateElement[value.raw=${COLOR_LITERAL}]`, message: colorMessage },
      ],
    },
  },
]);
