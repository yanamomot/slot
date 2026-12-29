package com.yanamomot.slot.phonecalls

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class CallRulesTest {
  private val minute = 60_000L

  private fun over(
    sinceStartMs: Long = minute,
    quietMs: Long = 0L,
    inCall: Boolean = false,
    ringing: Boolean = false,
    logWatched: Boolean = false,
    logged: Boolean = false
  ) = CallRules.isOver(sinceStartMs, quietMs, inCall, ringing, logWatched) { logged }

  @Test
  fun `one number with or without the country code is the same number`() {
    assertTrue(CallRules.sameNumber("+380991110001", "0991110001"))
    assertTrue(CallRules.sameNumber("+38 (099) 111-00-01", "380991110001"))
    assertFalse(CallRules.sameNumber("+380991110001", "+380991110002"))
  }

  @Test
  fun `a hidden number matches nothing, not even another hidden one`() {
    assertFalse(CallRules.sameNumber("", ""))
    assertFalse(CallRules.sameNumber("", "+380991110001"))
  }

  @Test
  fun `with the call log, a call is over once the log has it`() {
    assertTrue(over(inCall = true, logWatched = true, logged = true))
    assertFalse(over(inCall = true, logWatched = true, logged = false))
  }

  @Test
  fun `with the call log, a phone quiet for long has ended the call even if the log never shows it`() {
    assertFalse(over(quietMs = CallRules.QUIET_CALL_MS, logWatched = true))
    assertTrue(over(quietMs = CallRules.QUIET_CALL_MS + 1, logWatched = true))
    assertFalse(over(quietMs = CallRules.QUIET_CALL_MS + 1, inCall = true, logWatched = true))
  }

  @Test
  fun `without the call log, a call waits for its ringing to start`() {
    assertFalse(over(quietMs = CallRules.RING_START_GRACE_MS))
    assertTrue(over(quietMs = CallRules.RING_START_GRACE_MS + 1))
  }

  @Test
  fun `without the call log, a call that rang is over as soon as the phone goes quiet`() {
    assertTrue(over(ringing = true))
    assertFalse(over(ringing = true, inCall = true))
  }

  @Test
  fun `a call is forgotten after three hours whatever the phone says`() {
    assertFalse(over(sinceStartMs = CallRules.MAX_CALL_MS, inCall = true, logWatched = true))
    assertTrue(over(sinceStartMs = CallRules.MAX_CALL_MS + 1, inCall = true, logWatched = true))
  }

  @Test
  fun `a new call replaces an older one from the same number and keeps at most two`() {
    val kept = CallRules.keptWith(listOf("+380991110001", "+380991110002"), { it }, "0991110002", "0991110002")
    assertEquals(listOf("+380991110001", "0991110002"), kept)
    assertEquals(listOf("2", "3"), CallRules.keptWith(listOf("1", "2"), { it }, "3", "3"))
  }
}
