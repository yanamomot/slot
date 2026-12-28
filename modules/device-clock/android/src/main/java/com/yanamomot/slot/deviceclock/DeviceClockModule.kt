package com.yanamomot.slot.deviceclock

import android.os.SystemClock
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class DeviceClockModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("DeviceClock")

    /** Milliseconds since the phone started, sleep included; never set by hand, unlike the wall clock.
     * JavaScript's performance.now() stands still while the phone sleeps. A plain read, so synchronous. */
    Function("elapsedRealtimeMs") { SystemClock.elapsedRealtime().toDouble() }
  }
}
