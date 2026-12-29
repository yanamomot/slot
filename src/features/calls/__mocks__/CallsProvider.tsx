// The calls of a screen test: a test takes it with `jest.mock('@/features/calls/CallsProvider')`. No call is
// on the line. A screen that reads more of the calls gives its own factory.
// The file keeps the real module's extension, or Jest does not find it.
import type { useCalls as realUseCalls } from '../CallsProvider';

export const useCalls = (): Pick<ReturnType<typeof realUseCalls>, 'activeCall'> => ({ activeCall: null });
