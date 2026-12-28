// Jest (npm test). The run folders and Claude's worktrees hold copies of the tests, not more of them.
/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo',
  testPathIgnorePatterns: ['/node_modules/', '<rootDir>/.runs/', '<rootDir>/.claude/worktrees/'],
  modulePathIgnorePatterns: ['<rootDir>/.runs/', '<rootDir>/.claude/worktrees/'],
  setupFiles: ['<rootDir>/jest.setup.ts'],
};
