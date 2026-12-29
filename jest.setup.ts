import { jest } from '@jest/globals';
import { setUpTests } from 'react-native-reanimated';

// Native modules the app reads outside a test's own mocks. The phone's steady clock in a test is the
// test's own: performance.now(), which jest's fake timers move too.
jest.mock('./modules/device-clock/src/DeviceClockModule', () => ({
  __esModule: true,
  default: { elapsedRealtimeMs: () => performance.now() },
}));

// The keys a text field takes, filtered natively on the phone: nothing to filter in a test.
jest.mock('./modules/input-filter/src/InputFilterModule', () => ({
  __esModule: true,
  default: { allowOnly: jest.fn(() => Promise.resolve()) },
}));

// The theme's choice, kept in expo-sqlite's key-value store, which has no native side in Jest: nothing
// saved, so a screen draws in the light theme.
jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItemSync: () => null, setItemSync: () => undefined, removeItemSync: () => undefined },
}));

// New ids, made natively on the phone: Node's own UUIDs in a test.
jest.mock('expo-crypto', () => ({ randomUUID: () => globalThis.crypto.randomUUID() }));

// A screen test draws animated views (the "Відмінити" toast): Reanimated runs them on a test clock.
setUpTests();
