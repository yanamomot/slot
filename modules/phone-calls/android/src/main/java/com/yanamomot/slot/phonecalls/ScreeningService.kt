package com.yanamomot.slot.phonecalls

import android.telecom.Call
import android.telecom.CallScreeningService
import android.util.Log

/** Lets every call through untouched; it only notes the number for "Зараз на лінії" (2.2). */
class ScreeningService : CallScreeningService() {
  override fun onScreenCall(details: Call.Details) {
    // The answer goes first: whatever happens to the note below, the call must ring.
    respondToCall(details, CallResponse.Builder().build())
    val phone = details.handle?.schemeSpecificPart?.takeIf { it.isNotBlank() } ?: return
    try {
      CurrentCall.seen(this, phone, System.currentTimeMillis())
    } catch (error: Exception) {
      // Only "Зараз на лінії" is lost for this call; a crash here would show her an error during a call.
      Log.e("ScreeningService", "The number of this call could not be noted", error)
    }
  }
}
