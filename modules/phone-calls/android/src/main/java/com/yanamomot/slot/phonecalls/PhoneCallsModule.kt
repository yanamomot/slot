package com.yanamomot.slot.phonecalls

import android.Manifest
import android.app.Activity
import android.app.role.RoleManager
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.provider.CallLog
import android.provider.ContactsContract.CommonDataKinds.Phone
import androidx.core.content.ContextCompat
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

private const val CALL_EVENT = "onCall"
private const val ROLE_REQUEST_CODE = 4417
private const val PICK_REQUEST_CODE = 4418

class NoCallLogAccessException : CodedException("ERR_NO_CALL_LOG_ACCESS", "The call log permission is not granted", null)

class NoActivityException : CodedException("ERR_NO_ACTIVITY", "No activity to ask for the call screening role", null)

class CallLogUnreadableException : CodedException("ERR_CALL_LOG_UNREADABLE", "The call log could not be read", null)

class NoScreenException(error: ActivityNotFoundException) :
  CodedException("ERR_NO_SCREEN", "The phone has no screen for this request", error)

/** The phone's own call log (3.1) and the number of the call in progress (2.2), kept until the call is over. */
class PhoneCallsModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw IllegalStateException("No React context")

  private var rolePromise: Promise? = null
  private var pickPromise: Promise? = null

  private val onCall: (CurrentCall.Call) -> Unit = { call ->
    sendEvent(CALL_EVENT, mapOf("phone" to call.phone, "startedAtMs" to call.startedAtMs))
  }

  override fun definition() = ModuleDefinition {
    Name("PhoneCalls")

    Events(CALL_EVENT)

    OnStartObserving(CALL_EVENT) { CurrentCall.listen(onCall) }
    OnStopObserving(CALL_EVENT) { CurrentCall.stopListening(onCall) }
    // CurrentCall outlives the module, so a reload of the app must not leave this listener behind.
    OnDestroy { CurrentCall.stopListening(onCall) }

    /** The calls since a moment, newest first. Rejects without the call log permission. */
    AsyncFunction("readCallLog") { sinceMs: Double ->
      if (ContextCompat.checkSelfPermission(context, Manifest.permission.READ_CALL_LOG) != PackageManager.PERMISSION_GRANTED) {
        throw NoCallLogAccessException()
      }
      val rows = mutableListOf<Map<String, Any?>>()
      val cursor = context.contentResolver.query(
        CallLog.Calls.CONTENT_URI,
        arrayOf(CallLog.Calls._ID, CallLog.Calls.NUMBER, CallLog.Calls.TYPE, CallLog.Calls.DATE, CallLog.Calls.CACHED_NAME),
        "${CallLog.Calls.DATE} >= ?",
        arrayOf(sinceMs.toLong().toString()),
        "${CallLog.Calls.DATE} DESC"
      ) ?: throw CallLogUnreadableException()
      cursor.use {
        while (cursor.moveToNext()) {
          rows.add(
            mapOf(
              "id" to cursor.getLong(0).toString(),
              "phone" to cursor.getString(1),
              "type" to cursor.getInt(2),
              "atMs" to cursor.getLong(3).toDouble(),
              "contactName" to cursor.getString(4)
            )
          )
        }
      }
      rows
    }

    /** The call ringing or in progress, if the screening service saw its number. Async: it may read the
     * call log to drop a call that has ended, which is disk work the JS thread must not wait on. */
    AsyncFunction("currentCall") {
      CurrentCall.now(context)?.let { mapOf("phone" to it.phone, "startedAtMs" to it.startedAtMs.toDouble()) }
    }

    // The call screening role exists from Android 10; before it there is no caller ID, the rest works.
    Function("hasScreeningRole") {
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return@Function false
      val roles = context.getSystemService(RoleManager::class.java)
      roles.isRoleAvailable(RoleManager.ROLE_CALL_SCREENING) && roles.isRoleHeld(RoleManager.ROLE_CALL_SCREENING)
    }

    /** Opens Android's own question about caller ID; resolves with whether it was granted. */
    AsyncFunction("requestScreeningRole") { promise: Promise ->
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
        promise.resolve(false)
        return@AsyncFunction
      }
      val roles = context.getSystemService(RoleManager::class.java)
      if (roles.isRoleHeld(RoleManager.ROLE_CALL_SCREENING)) {
        promise.resolve(true)
        return@AsyncFunction
      }
      val activity = appContext.currentActivity ?: throw NoActivityException()
      rolePromise?.resolve(false)
      try {
        activity.startActivityForResult(roles.createRequestRoleIntent(RoleManager.ROLE_CALL_SCREENING), ROLE_REQUEST_CODE)
        rolePromise = promise
      } catch (error: ActivityNotFoundException) {
        rolePromise = null
        promise.reject(NoScreenException(error))
      }
    }

    /** Android's own list of phone numbers from the contacts; resolves with the picked one, or null when
     * she backs out. The picker lends access to that one number only, so no contacts permission is needed. */
    AsyncFunction("pickContactPhone") { promise: Promise ->
      val activity = appContext.currentActivity ?: throw NoActivityException()
      pickPromise?.resolve(null)
      try {
        activity.startActivityForResult(Intent(Intent.ACTION_PICK, Phone.CONTENT_URI), PICK_REQUEST_CODE)
        pickPromise = promise
      } catch (error: ActivityNotFoundException) {
        pickPromise = null
        promise.reject(NoScreenException(error))
      }
    }

    OnActivityResult { _, payload ->
      when (payload.requestCode) {
        ROLE_REQUEST_CODE -> {
          rolePromise?.resolve(payload.resultCode == Activity.RESULT_OK)
          rolePromise = null
        }
        PICK_REQUEST_CODE -> {
          val promise = pickPromise ?: return@OnActivityResult
          pickPromise = null
          val uri = payload.data?.data
          if (payload.resultCode != Activity.RESULT_OK || uri == null) {
            promise.resolve(null)
            return@OnActivityResult
          }
          // The promise is taken already, so every way out of here must settle it.
          val picked =
            try {
              context.contentResolver.query(uri, arrayOf(Phone.NUMBER, Phone.DISPLAY_NAME), null, null, null)?.use { cursor ->
                if (cursor.moveToFirst()) mapOf("phone" to cursor.getString(0), "name" to cursor.getString(1)) else null
              }
            } catch (error: RuntimeException) {
              promise.reject(CodedException("ERR_PICKED_PHONE_UNREADABLE", "The picked contact phone could not be read", error))
              return@OnActivityResult
            }
          if (picked != null) promise.resolve(picked)
          else promise.reject(CodedException("ERR_PICKED_PHONE_UNREADABLE", "The picked contact phone could not be read", null))
        }
      }
    }
  }
}
