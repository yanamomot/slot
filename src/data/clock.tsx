import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { MS_PER_MINUTE, clinicIso } from '@/format/date';

// The clinic's "now" for every screen: the phone's clock, read again at each new minute and whenever the
// app comes back, so "today", the past visits and the nearest free time follow the real day. A dev build
// can pin it to a fixed moment (slot://dev/clock), so the Maestro flows meet the demo day.

type ClockValue = {
  /** The current moment as the phone stores moments (`clinicIso`); changes once a minute. */
  now: string;
  /** The phone's own clock, read at the same times as `now`, a pinned moment or not. */
  phoneNow: string;
  /** The pinned moment of a dev build, null when the clock is real. */
  pinned: string | null;
  /** The current moment read right now, not at the last minute: for a save retried minutes after the tap. */
  readNow: () => string;
  /** Dev only: fixes the clock to a moment, or null to let it run again. */
  pin: (moment: string | null) => void;
};

const ClockContext = createContext<ClockValue | null>(null);

const readClock = (): string => clinicIso(new Date());

/** How long until the phone's clock turns to the next minute. */
export const msToNextMinute = (ms: number): number => MS_PER_MINUTE - (ms % MS_PER_MINUTE);

export const ClockProvider = ({ children }: { children: ReactNode }) => {
  const [real, setReal] = useState(readClock);
  const [pinned, setPinned] = useState<string | null>(null);
  // `readNow` of a render gone by still reads the pin of now: a save retried after it was moved meets it.
  const pinnedNow = useRef<string | null>(null);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = () => {
      clearTimeout(timer);
      setReal(readClock());
      timer = setTimeout(tick, msToNextMinute(Date.now()));
    };
    timer = setTimeout(tick, msToNextMinute(Date.now()));
    // Timers stop while the app is in the background: back in front, the clock is read at once.
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') tick();
    });
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, []);

  const pin = (moment: string | null) => {
    if (!__DEV__) throw new Error('The clock is pinned only in a dev build');
    pinnedNow.current = moment;
    setPinned(moment);
  };

  return (
    <ClockContext.Provider
      value={{ now: pinned ?? real, phoneNow: real, pinned, pin, readNow: () => pinnedNow.current ?? readClock() }}
    >
      {children}
    </ClockContext.Provider>
  );
};

export const useClock = (): ClockValue => {
  const value = useContext(ClockContext);
  if (!value) throw new Error('useClock is used outside ClockProvider');
  return value;
};
