// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

// Colours live only in src/theme/tokens.ts; everything else reads them through useTheme().
const COLOR_LITERAL = '/#[0-9a-fA-F]{3,8}\\b|\\b(rgb|rgba|hsl|hsla)\\(/';
const colorMessage = 'No colour literals outside src/theme: take the colour from useTheme().';
const colorRules = [
  { selector: `Literal[value=${COLOR_LITERAL}]`, message: colorMessage },
  { selector: `TemplateElement[value.raw=${COLOR_LITERAL}]`, message: colorMessage },
];
// A settings save goes through useClinicSave, which ignores a second tap; a bare changeClinic would not.
const clinicSaveMessage =
  'Save a settings change with useClinicSave, not changeClinic: a second tap must not save twice.';
const clinicSaveRules = [
  { selector: "MemberExpression[property.name='changeClinic']", message: clinicSaveMessage },
  { selector: "Property[key.name='changeClinic']", message: clinicSaveMessage },
];

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', 'android/*', 'ios/*', '.expo/*', '.runs/*'],
  },
  {
    // A save or a sync nobody waits for loses its failure. An async `onPress` is fine: the handlers
    // themselves never reject (`checksVoidReturn`).
    files: ['**/*.{ts,tsx}'],
    languageOptions: { parserOptions: { projectService: true } },
    rules: {
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-misused-promises': ['error', { checksVoidReturn: false }],
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/theme/**'],
    rules: { 'no-restricted-syntax': ['error', ...colorRules, ...clinicSaveRules] },
  },
  {
    // Where changeClinic is made and the one hook that wraps it.
    files: ['src/data/**/*.{ts,tsx}', 'src/features/settings/useClinicSave.ts'],
    rules: { 'no-restricted-syntax': ['error', ...colorRules] },
  },
  // The layers of the app: ui draws, data keeps; neither reaches up.
  {
    files: ['src/ui/**/*.{ts,tsx}'],
    rules: {
      // Reporting a failure to Sentry is the one thing ui and data take from the features.
      'no-restricted-imports': ['error', { patterns: [{ regex: '^@/(data/|features/(?!crashes/reportProblem$))' }] }],
    },
  },
  {
    files: ['src/data/**/*.{ts,tsx}'],
    rules: {
      // Reporting a failure to Sentry is the one thing data takes from the features.
      'no-restricted-imports': ['error', { patterns: [{ regex: '^@/(ui/|features/(?!crashes/reportProblem$))' }] }],
    },
  },
]);
