import { jest } from '@jest/globals';

// Native modules the app reads outside a test's own mocks. The phone's steady clock in a test is the
// test's own: performance.now(), which jest's fake timers move too.
jest.mock('./modules/device-clock/src/DeviceClockModule', () => ({
  __esModule: true,
  default: { elapsedRealtimeMs: () => performance.now() },
}));
