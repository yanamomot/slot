import {
  createContext,
  useContext,
  useEffect,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from 'react';
import { AppState, Linking, PermissionsAndroid } from 'react-native';

import { CALL_END_CHECK_MS, CALL_LOG_DAYS } from '@/config';
import { useClock } from '@/data/clock';
import type { ActiveCall, CallLogEntry } from '@/data/types';
import { MS_PER_MINUTE, MINUTES_PER_HOUR, HOURS_PER_DAY, clinicIso, dayKeyOf } from '@/format/date';
import { reportErrorOnce } from '@/features/crashes/reportProblem';
import { checkPhone } from '@/format/phone';

import PhoneCalls from '@modules/phone-calls/src/PhoneCallsModule';
import type { NativeCurrentCall, NativePickedPhone } from '@modules/phone-calls/src/PhoneCalls.types';

import { askForCallerId } from './callerId';
import { callLogEntries } from './callLog';
import { latestOnly } from './latestOnly';

// The phone's calls for step 1 (2.2, 3.1): the call on the line from caller ID, and the call log of the
// last days. Both are read from the phone each time and never stored (specification: row 3). A dev build
// with the clock pinned to the demo moment (Maestro, slot://dev/clock) shows the prototype's calls instead.

type DemoCalls = typeof import('@/data/demo').demoCallsOn;

/** The demo calls. Imported inside `if (__DEV__)`, which a release build removes before it bundles, so the
 * demo data stays out of the release bundle; a module function, because React Compiler skips a component
 * with an `import()` in it. */
const loadDemoCalls = async (): Promise<DemoCalls> => {
  if (__DEV__) return (await import('@/data/demo')).demoCallsOn;
  throw new Error('The demo calls exist only in a dev build');
};

export type Access = 'granted' | 'denied';

/** The number as the contact keeps it: step 1 checks it like a typed one. */
export type PickedPhone = { name: string | null; phone: string };

type CallsValue = {
  /** The call ringing or in progress, null when there is none or caller ID is off. */
  activeCall: ActiveCall | null;
  recentCalls: readonly CallLogEntry[];
  /** Null, like callerIdOn, until the phone has answered the first reading. */
  callLogAccess: Access | null;
  callerIdOn: boolean | null;
  /** Each opens Android's own question and resolves with the answer. Once she has said "don't ask
   * again", Android shows no question, so the call log opens the app's settings page instead. */
  allowCallLog: () => Promise<boolean>;
  allowCallerId: () => Promise<boolean>;
  /** A number from Android's contact picker; null when she backs out or the number cannot be read. */
  pickContact: () => Promise<PickedPhone | null>;
  /** Dev only (UI kit): the demo call on and off, to see step 1 with and without it. */
  setDemoCallOn: (on: boolean) => void;
};

const CallsContext = createContext<CallsValue | null>(null);

const CALL_LOG = PermissionsAndroid.PERMISSIONS.READ_CALL_LOG;
const CALL_LOG_SPAN_MS = CALL_LOG_DAYS * HOURS_PER_DAY * MINUTES_PER_HOUR * MS_PER_MINUTE;

const fromNative = (call: NativeCurrentCall | null): ActiveCall | null => {
  if (call === null) return null;
  const checked = checkPhone(call.phone);
  return checked.ok ? { phoneE164: checked.e164, startedAt: clinicIso(new Date(call.startedAtMs)) } : null;
};

const toPicked = (picked: NativePickedPhone | null): PickedPhone | null =>
  picked?.phone == null ? null : { name: picked.name, phone: picked.phone };

type Snapshot = {
  activeCall: ActiveCall | null;
  recentCalls: readonly CallLogEntry[];
  callLogAccess: Access | null;
  callerIdOn: boolean | null;
  /** The call the phone reported, as it reported it: kept even when its number cannot be shown, so the
   * check below goes on while any call is on the line. */
  lineKey: string | null;
};

const NOTHING: Snapshot = {
  activeCall: null,
  recentCalls: [],
  callLogAccess: null,
  callerIdOn: null,
  lineKey: null,
};

const lineKeyOf = (call: NativeCurrentCall | null): string | null =>
  call ? `${call.phone} ${call.startedAtMs}` : null;

/** The log is read on its own: a log the phone fails to give keeps the last list, while the call on the
 * line and caller ID still update. */
const readRecent = async (granted: boolean): Promise<readonly CallLogEntry[] | null> => {
  if (!granted) return [];
  try {
    return callLogEntries(await PhoneCalls.readCallLog(Date.now() - CALL_LOG_SPAN_MS));
  } catch (error) {
    reportErrorOnce('Could not read the call log; the last list stays', error);
    return null;
  }
};

/** What one reading gives: `recentCalls` is null when the log could not be read this time. */
type Reading = Omit<Snapshot, 'recentCalls'> & { recentCalls: readonly CallLogEntry[] | null };

const readCalls = async (): Promise<Reading> => {
  const granted = await PermissionsAndroid.check(CALL_LOG);
  const line = await PhoneCalls.currentCall();
  return {
    activeCall: fromNative(line),
    lineKey: lineKeyOf(line),
    callerIdOn: PhoneCalls.hasScreeningRole(),
    callLogAccess: granted ? 'granted' : 'denied',
    recentCalls: await readRecent(granted),
  };
};

// Readings overlap (a return to the app, then a new call): only the one started last is shown.
const newestOnly = latestOnly();

/** Reads the calls again and shows them; a failure only leaves the last ones on screen. */
const refresh = (setSnapshot: Dispatch<SetStateAction<Snapshot>>) => {
  newestOnly(readCalls()).then(
    (reading) => {
      if (reading) setSnapshot((last) => ({ ...reading, recentCalls: reading.recentCalls ?? last.recentCalls }));
    },
    (error: unknown) => reportErrorOnce('Could not read the phone calls', error),
  );
};

export const CallsProvider = ({ children }: { children: ReactNode }) => {
  const { now, pinned } = useClock();
  const [snapshot, setSnapshot] = useState<Snapshot>(NOTHING);
  const [demoCallOn, setDemoCallOn] = useState(true);
  const [demoCalls, setDemoCalls] = useState<DemoCalls | null>(null);

  useEffect(() => {
    if (__DEV__ && pinned !== null) {
      loadDemoCalls().then(
        (demoCallsOn) => setDemoCalls(() => demoCallsOn),
        (error: unknown) => console.error('Could not load the demo calls', error),
      );
    }
  }, [pinned]);

  // Read on start, on every return to the app (she may have talked meanwhile) and when caller ID sees a
  // new call while the app is open.
  useEffect(() => {
    refresh(setSnapshot);
    const appState = AppState.addEventListener('change', (next) => {
      if (next === 'active') refresh(setSnapshot);
    });
    const calls = PhoneCalls.addListener('onCall', () => refresh(setSnapshot));
    return () => {
      appState.remove();
      calls.remove();
    };
  }, []);

  // A call on the line ends without telling the app: check until it is gone or another one is on the line
  // (a waiting call that gave up leaves the first), then read again.
  const { lineKey, ...onScreen } = snapshot;
  useEffect(() => {
    if (lineKey === null) return;
    let checking = false;
    let stopped = false;
    const timer = setInterval(() => {
      // A slow check is not stacked on by the next tick.
      if (checking) return;
      checking = true;
      PhoneCalls.currentCall()
        .then(
          (line) => {
            if (!stopped && lineKeyOf(line) !== lineKey) refresh(setSnapshot);
          },
          // The check simply runs again on the next tick; the failure is reported once, not every few seconds.
          (error: unknown) => reportErrorOnce('Could not check the call on the line', error),
        )
        .finally(() => {
          checking = false;
        });
    }, CALL_END_CHECK_MS);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [lineKey]);

  const demo = __DEV__ && pinned !== null && demoCalls !== null ? demoCalls(dayKeyOf(now)) : null;

  const value: CallsValue = {
    ...(demo
      ? {
          activeCall: demoCallOn ? demo.activeCall : null,
          recentCalls: demo.recentCalls,
          callLogAccess: 'granted',
          callerIdOn: true,
        }
      : onScreen),
    allowCallLog: async () => {
      const answer = await PermissionsAndroid.request(CALL_LOG);
      if (answer === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) await Linking.openSettings();
      refresh(setSnapshot);
      return answer === PermissionsAndroid.RESULTS.GRANTED;
    },
    allowCallerId: async () => {
      const granted = await askForCallerId();
      refresh(setSnapshot);
      return granted;
    },
    pickContact: async () => toPicked(await PhoneCalls.pickContactPhone()),
    setDemoCallOn,
  };

  return <CallsContext.Provider value={value}>{children}</CallsContext.Provider>;
};

export const useCalls = (): CallsValue => {
  const value = useContext(CallsContext);
  if (!value) throw new Error('useCalls is used outside CallsProvider');
  return value;
};
