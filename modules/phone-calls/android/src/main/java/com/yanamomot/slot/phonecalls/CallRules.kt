package com.yanamomot.slot.phonecalls

/**
 * When a call the screening service saw is over, and which calls are kept: plain decisions, apart from the
 * phone's audio mode and call log that `CurrentCall` reads, so they can be tested on their own.
 */
internal object CallRules {
  // Screening runs before the phone starts to ring, so without the call log a call is kept this long until
  // the ringing begins; a caller who hangs up before that leaves nothing behind.
  const val RING_START_GRACE_MS = 15_000L

  // With the call log a call is over once the log has it. A phone that stays out of a call this long has
  // ended it anyway: a silent ringer may never show in the audio mode, but no call rings longer than this.
  const val QUIET_CALL_MS = 90_000L

  // A call kept longer than this is forgotten whatever the phone says: no conversation at the clinic
  // lasts so long, and a number must not stay behind when the end of a call was never seen.
  const val MAX_CALL_MS = 3 * 60 * 60 * 1000L

  // One call in progress and one waiting on the line.
  private const val KEPT_CALLS = 2

  // The screening service and the call log may write one number with or without the country code.
  private const val MATCHED_DIGITS = 9

  fun sameNumber(a: String, b: String): Boolean {
    val left = a.filter(Char::isDigit).takeLast(MATCHED_DIGITS)
    return left.isNotEmpty() && left == b.filter(Char::isDigit).takeLast(MATCHED_DIGITS)
  }

  /**
   * `quietMs`: since the call was seen. `logWatched`: the call log was readable when the call was seen and
   * still is, so `logged` (read only then) tells whether the log already has the call.
   */
  fun isOver(
    sinceStartMs: Long,
    quietMs: Long,
    inCall: Boolean,
    ringing: Boolean,
    logWatched: Boolean,
    logged: () -> Boolean
  ): Boolean =
    when {
      sinceStartMs > MAX_CALL_MS -> true
      logWatched -> logged() || (!inCall && quietMs > QUIET_CALL_MS)
      else -> !inCall && (ringing || quietMs > RING_START_GRACE_MS)
    }

  /** The calls kept once `added` (from `phone`) is seen: an older call from that number goes, newest last. */
  fun <T> keptWith(calls: List<T>, phoneOf: (T) -> String, added: T, phone: String): List<T> =
    (calls.filterNot { sameNumber(phoneOf(it), phone) } + added).takeLast(KEPT_CALLS)
}
