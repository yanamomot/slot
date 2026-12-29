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

// A screen's scroll makes room for the "Відмінити" toast through ToastScrollView; a bare vertical ScrollView
// forgets it, and the last item stays under the toast. A horizontal strip ends long before the toast.
const scrollRules = [
  {
    selector: "JSXOpeningElement[name.name='ScrollView']:not(:has(JSXAttribute[name.name='horizontal']))",
    message: 'Scroll a screen with ToastScrollView (features/undo/ToastScroll), so the toast never covers its end.',
  },
];

// A stack of screens is a ScreenStack: it holds a leaving screen's data after a save (ScreenDataProvider) and
// paints the app's background. A bare expo-router Stack drops both, so a saved screen flashes empty.
const STACK_MESSAGE = 'Make a stack of screens with ScreenStack (features/navigation/ScreenStack), not a bare Stack.';
const stackRules = [
  {
    selector: "JSXOpeningElement[name.name='Stack']",
    message: STACK_MESSAGE,
  },
  {
    // The same under another name.
    selector:
      "ImportDeclaration[source.value='expo-router'] > ImportSpecifier[imported.name='Stack'][local.name!='Stack']",
    message: STACK_MESSAGE,
  },
  {
    // The same through a namespace import (`<Router.Stack>`).
    selector: "JSXOpeningElement[name.type='JSXMemberExpression'][name.property.name='Stack']",
    message: STACK_MESSAGE,
  },
];

// Lucide's main entry lists every icon and Metro bundles all of them: icons come from src/ui/icons.tsx.
const LUCIDE_ENTRY = {
  name: 'lucide-react-native',
  allowTypeImports: true,
  message: 'Import icons from @/ui/icons (one file per icon), or add the icon there.',
};

// The start of an import that reaches another top folder of src/: the alias, or a relative path that climbs.
const LEAVES_FOLDER = '^(@/|(\\.\\./)+)';

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', 'android/*', 'ios/*', '.expo/*', '.runs/*', '.claude/worktrees/**'],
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
    rules: { '@typescript-eslint/no-restricted-imports': ['error', { paths: [LUCIDE_ENTRY] }] },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/theme/**'],
    rules: { 'no-restricted-syntax': ['error', ...colorRules, ...clinicSaveRules] },
  },
  {
    // The screens and their layouts. The root layout draws the crash screen outside the toast's providers.
    files: ['src/app/**/*.{ts,tsx}'],
    ignores: ['src/app/_layout.tsx'],
    rules: { 'no-restricted-syntax': ['error', ...colorRules, ...clinicSaveRules, ...scrollRules, ...stackRules] },
  },
  {
    files: ['src/app/_layout.tsx'],
    rules: { 'no-restricted-syntax': ['error', ...colorRules, ...clinicSaveRules, ...stackRules] },
  },
  {
    // The parts of the screens. The restore screen is drawn outside the toast's providers, and ToastScrollView
    // is the one place a ScrollView is wrapped.
    files: ['src/features/**/*.{ts,tsx}'],
    ignores: [
      'src/features/sync/RestoreScreen.tsx',
      'src/features/undo/ToastScroll.tsx',
      'src/features/settings/useClinicSave.ts',
    ],
    rules: { 'no-restricted-syntax': ['error', ...colorRules, ...clinicSaveRules, ...scrollRules] },
  },
  {
    // Where changeClinic is made and the one hook that wraps it.
    files: ['src/data/**/*.{ts,tsx}', 'src/features/settings/useClinicSave.ts'],
    rules: { 'no-restricted-syntax': ['error', ...colorRules] },
  },
  // The layers of the app: ui draws, data keeps; neither reaches up, by the `@/` alias or by a relative path.
  {
    files: ['src/ui/**/*.{ts,tsx}'],
    rules: {
      // Reporting a failure to Sentry is the one thing ui and data take from the features.
      'no-restricted-imports': [
        'error',
        { patterns: [{ regex: `${LEAVES_FOLDER}(data/|features/(?!crashes/reportProblem$))` }] },
      ],
    },
  },
  {
    files: ['src/data/**/*.{ts,tsx}'],
    rules: {
      // Reporting a failure to Sentry is the one thing data takes from the features.
      'no-restricted-imports': [
        'error',
        { patterns: [{ regex: `${LEAVES_FOLDER}(ui/|features/(?!crashes/reportProblem$))` }] },
      ],
    },
  },
]);
