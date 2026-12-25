import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { AppState, Linking, PermissionsAndroid } from 'react-native';

import { CALL_END_CHECK_MS, CALL_LOG_DAYS } from '@/config';
import { useClock } from '@/data/clock';
import { demoCallsOn } from '@/data/demo';
import type { ActiveCall, CallLogEntry } from '@/data/types';
import { MS_PER_MINUTE, MINUTES_PER_HOUR, HOURS_PER_DAY, clinicIso, dayKeyOf } from '@/format/date';
import { checkPhone } from '@/format/phone';

import PhoneCalls from '../../../modules/phone-calls/src/PhoneCallsModule';
import type { NativePickedPhone } from '../../../modules/phone-calls/src/PhoneCalls.types';

import { callLogEntries } from './callLog';

// The phone's calls for step 1 (2.2, 3.1): the call on the line from caller ID, and the call log of the
// last days. Both are read from the phone each time and never stored (specification: row 3). A dev build
// with the clock pinned to the demo moment (Maestro, slot://dev/clock) shows the prototype's calls instead.

export type Access = 'granted' | 'denied';

/** The number as the contact keeps it: step 1 checks it like a typed one. */
export type PickedPhone = { name: string | null; phone: string };

type CallsValue = {
  /** The call ringing or in progress, null when there is none or caller ID is off. */
  activeCall: ActiveCall | null;
  recentCalls: readonly CallLogEntry[];
  callLogAccess: Access;
  callerIdOn: boolean;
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

const fromNative = (call: { phone: string; startedAtMs: number } | null): ActiveCall | null => {
  if (call === null) return null;
  const checked = checkPhone(call.phone);
  return checked.ok ? { phoneE164: checked.e164, startedAt: clinicIso(new Date(call.startedAtMs)) } : null;
};

const toPicked = (picked: NativePickedPhone | null): PickedPhone | null =>
  picked?.phone == null ? null : { name: picked.name, phone: picked.phone };

type Snapshot = {
  activeCall: ActiveCall | null;
  recentCalls: readonly CallLogEntry[];
  callLogAccess: Access;
  callerIdOn: boolean;
};

const NOTHING: Snapshot = { activeCall: null, recentCalls: [], callLogAccess: 'denied', callerIdOn: false };

const readCalls = async (): Promise<Snapshot> => {
  const granted = await PermissionsAndroid.check(CALL_LOG);
  return {
    activeCall: fromNative(PhoneCalls.currentCall()),
    callerIdOn: PhoneCalls.hasScreeningRole(),
    callLogAccess: granted ? 'granted' : 'denied',
    recentCalls: granted ? callLogEntries(await PhoneCalls.readCallLog(Date.now() - CALL_LOG_SPAN_MS)) : [],
  };
};

/** Reads the calls again and shows them; a failure only leaves the last ones on screen. */
const refresh = (show: (snapshot: Snapshot) => void) => {
  readCalls().then(show, (error: unknown) => console.error('Could not read the phone calls', error));
};

export const CallsProvider = ({ children }: { children: ReactNode }) => {
  const { now, pinned } = useClock();
  const [snapshot, setSnapshot] = useState<Snapshot>(NOTHING);
  const [demoCallOn, setDemoCallOn] = useState(true);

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

  // A call on the line ends without telling the app: check until it is gone, then read the log again.
  const onLine = snapshot.activeCall !== null;
  useEffect(() => {
    if (!onLine) return;
    const timer = setInterval(() => {
      if (PhoneCalls.currentCall() === null) refresh(setSnapshot);
    }, CALL_END_CHECK_MS);
    return () => clearInterval(timer);
  }, [onLine]);

  const demo = __DEV__ && pinned !== null ? demoCallsOn(dayKeyOf(now)) : null;

  const value: CallsValue = {
    ...(demo
      ? {
          activeCall: demoCallOn ? demo.activeCall : null,
          recentCalls: demo.recentCalls,
          callLogAccess: 'granted',
          callerIdOn: true,
        }
      : snapshot),
    allowCallLog: async () => {
      const answer = await PermissionsAndroid.request(CALL_LOG);
      if (answer === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) await Linking.openSettings();
      refresh(setSnapshot);
      return answer === PermissionsAndroid.RESULTS.GRANTED;
    },
    allowCallerId: async () => {
      const granted = await PhoneCalls.requestScreeningRole();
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
