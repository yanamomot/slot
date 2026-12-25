package com.yanamomot.slot.phonecalls

import android.telecom.Call
import android.telecom.CallScreeningService

/** Lets every call through untouched; it only notes the number for "Зараз на лінії" (2.2). */
class ScreeningService : CallScreeningService() {
  override fun onScreenCall(details: Call.Details) {
    details.handle?.schemeSpecificPart?.takeIf { it.isNotBlank() }?.let { phone ->
      CurrentCall.seen(phone, System.currentTimeMillis())
    }
    respondToCall(details, CallResponse.Builder().build())
  }
}
