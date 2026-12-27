import { CLOCK_WRONG_AFTER_MS } from '@/config';

type ClockEvidence = {
  /** The phone's clock (ms). */
  phoneNow: number;
  /** Phone time minus server time at the cloud's latest answer, or null without one. */
  skew: number | null;
  /** The newest time the server has stamped on a record of the phone, or null before any. */
  stamp: number | null;
};

/**
 * Whether the phone's clock is obviously wrong. An answer of the cloud tells it both ways. Without one,
 * only a clock behind can be told: the server's stamp has passed for sure, but may be long ago.
 */
export const isClockWrong = ({ phoneNow, skew, stamp }: ClockEvidence): boolean => {
  if (skew !== null) return Math.abs(skew) > CLOCK_WRONG_AFTER_MS;
  return stamp !== null && stamp - phoneNow > CLOCK_WRONG_AFTER_MS;
};
