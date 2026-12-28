import { CLOCK_WRONG_AFTER_MS } from '@/config';

type ClockEvidence = {
  /** The phone's clock (ms). */
  phoneNow: number;
  /** Phone time minus server time at the cloud's latest answer, or null without one. */
  skew: number | null;
  /** The newest time the server has stamped on a record of the phone, or null before any. */
  stamp: number | null;
  /** The cloud's latest answer even when `skew` no longer applies: the skew it measured, and the least the
   * server's time can be now (`serverTimeAtLeast`); null before any answer. */
  last: { skew: number; serverAtLeast: number } | null;
};

/**
 * Whether the phone's clock is obviously wrong. An answer of the cloud tells it both ways. Without one,
 * only a clock behind can be told: the server's stamp has passed for sure, but may be long ago.
 */
export const isClockWrong = ({ phoneNow, skew, stamp, last }: ClockEvidence): boolean => {
  if (skew !== null) return Math.abs(skew) > CLOCK_WRONG_AFTER_MS;
  // The phone slept or its clock was set, so the latest answer measures it no more. A clock that answer
  // found wrong stays wrong until it agrees with the server's time the answer and the steady clock vouch
  // for (a clock put right), or a new answer judges it again. A clock put right during a long sleep keeps
  // the warning until that answer: only Android's elapsedRealtime, which counts the sleep, tells it sooner.
  if (
    last !== null &&
    Math.abs(last.skew) > CLOCK_WRONG_AFTER_MS &&
    Math.abs(phoneNow - last.serverAtLeast) > CLOCK_WRONG_AFTER_MS
  ) {
    return true;
  }
  return stamp !== null && stamp - phoneNow > CLOCK_WRONG_AFTER_MS;
};

/** Whether the server's newest stamp is worth reading: only while no answer of the cloud is known, the one
 * case `isClockWrong` uses it. The read scans every table, so it is skipped otherwise. */
export const needsStamp = (skew: number | null): boolean => skew === null;
