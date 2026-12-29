// Jest (npm test). The run folders and Claude's worktrees hold copies of the tests, not more of them.
const preset = require('jest-expo/jest-preset');

/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo',
  testPathIgnorePatterns: ['/node_modules/', '<rootDir>/.runs/', '<rootDir>/.claude/worktrees/'],
  modulePathIgnorePatterns: ['<rootDir>/.runs/', '<rootDir>/.claude/worktrees/'],
  // Reanimated's own Jest setup (its testing guide): its web build, not the native one, and its test clock.
  resolver: 'react-native-reanimated/jest/resolver',
  // FlashList gives only ES modules, which the preset leaves untransformed, so a screen with a long list
  // could not be loaded: it joins the preset's list of packages to transform.
  transformIgnorePatterns: preset.transformIgnorePatterns.map((pattern) =>
    pattern.replace('(.pnpm|', '(.pnpm|@shopify/flash-list|'),
  ),
  setupFilesAfterEnv: ['<rootDir>/jest.setup.ts'],
  // A screen test draws icons: the icon package gives React Native only ES modules, so Jest takes the
  // CommonJS build of the same icons.
  moduleNameMapper: {
    '^lucide-react-native/icons/(.*)$': '<rootDir>/node_modules/lucide-react-native/dist/cjs/icons/$1.js',
  },
};
