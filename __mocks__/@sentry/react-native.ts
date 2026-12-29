import { jest } from '@jest/globals';

// Jest cannot load the SDK (its core is an ES module), so every test gets this in its place; only the
// calls the app's own logic makes are here.
export const captureException = jest.fn();
export const captureMessage = jest.fn();
export const captureEvent = jest.fn();
export const addBreadcrumb = jest.fn();
