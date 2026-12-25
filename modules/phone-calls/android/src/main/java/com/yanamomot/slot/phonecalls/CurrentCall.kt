package com.yanamomot.slot.phonecalls

import android.content.Context
import android.media.AudioManager
import android.os.Build
import android.os.SystemClock

// Screening runs before the phone starts to ring, so a call is kept this long until the ringing begins;
// a caller who hangs up before that leaves nothing behind.
private const val RING_START_GRACE_MS = 15_000L

/** The call the screening service saw last. Kept in memory only, never written anywhere: the number is
 * a patient's, and it means nothing once the call is over. */
object CurrentCall {
  data class Call(val phone: String, val startedAtMs: Long)

  private var call: Call? = null
  private var seenAtElapsedMs = 0L
  private var ringing = false
  private val listeners = mutableSetOf<(Call) -> Unit>()

  @Synchronized
  fun seen(phone: String, startedAtMs: Long) {
    val next = Call(phone, startedAtMs)
    call = next
    seenAtElapsedMs = SystemClock.elapsedRealtime()
    ringing = false
    listeners.toList().forEach { it(next) }
  }

  /** The call while the phone is about to ring, ringing or talking; null, and forgotten, once it is over. */
  @Synchronized
  fun now(context: Context): Call? {
    if (call == null) return null
    val mode = (context.getSystemService(Context.AUDIO_SERVICE) as AudioManager).mode
    val inCall =
      mode == AudioManager.MODE_RINGTONE ||
        mode == AudioManager.MODE_IN_CALL ||
        (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R && mode == AudioManager.MODE_CALL_SCREENING)
    if (inCall) {
      ringing = true
    } else if (ringing || SystemClock.elapsedRealtime() - seenAtElapsedMs > RING_START_GRACE_MS) {
      call = null
    }
    return call
  }

  @Synchronized
  fun listen(listener: (Call) -> Unit) {
    listeners.add(listener)
  }

  @Synchronized
  fun stopListening(listener: (Call) -> Unit) {
    listeners.remove(listener)
  }
}
