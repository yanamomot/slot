package com.yanamomot.slot.phonecalls

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.media.AudioManager
import android.os.Build
import android.os.SystemClock
import android.provider.CallLog
import android.provider.Settings
import android.util.Log
import androidx.core.content.ContextCompat
import org.json.JSONArray
import org.json.JSONException
import org.json.JSONObject

// Screening runs before the phone starts to ring, so without the call log a call is kept this long until
// the ringing begins; a caller who hangs up before that leaves nothing behind.
private const val RING_START_GRACE_MS = 15_000L

// With the call log a call is over once the log has it. A phone that stays out of a call this long has
// ended it anyway: a silent ringer may never show in the audio mode, but no call rings longer than this.
private const val QUIET_CALL_MS = 90_000L

// A call kept longer than this is forgotten whatever the phone says: no conversation at the clinic
// lasts so long, and a number must not stay behind when the end of a call was never seen.
private const val MAX_CALL_MS = 3 * 60 * 60 * 1000L

// One call in progress and one waiting on the line.
private const val KEPT_CALLS = 2

// The screening service and the call log may write one number with or without the country code.
private const val MATCHED_DIGITS = 9

// The newest call log entry when a call was seen is unknown: there was no access to the log.
private const val NO_LOG = -1L

private const val STORE = "current_call"
private const val CALLS = "calls"
private const val TAG = "CurrentCall"

/**
 * The calls the screening service saw that are not over yet, newest last. They are kept in memory and in
 * the app's private storage, so they outlive the system closing the app in the background between the
 * start of a call and the moment the app is opened (decision 10-release 21). A call is erased the first
 * time the app asks after it is over: the number is a patient's, and it means nothing afterwards.
 */
object CurrentCall {
  data class Call(val phone: String, val startedAtMs: Long)

  private data class Seen(
    val call: Call,
    val seenAtElapsedMs: Long,
    val bootCount: Int,
    val logIdBefore: Long,
    val ringing: Boolean
  )

  private var calls = emptyList<Seen>()
  private var loaded = false
  private val listeners = mutableSetOf<(Call) -> Unit>()

  @Synchronized
  fun seen(context: Context, phone: String, startedAtMs: Long) {
    if (!loaded) load(context)
    // Calls that are over go first, so a new call never pushes out the one still in progress.
    prune(context)
    val call = Call(phone, startedAtMs)
    val seen = Seen(call, SystemClock.elapsedRealtime(), bootCount(context), newestLogId(context), ringing = false)
    calls = (calls.filterNot { sameNumber(it.call.phone, phone) } + seen).takeLast(KEPT_CALLS)
    save(context)
    listeners.toList().forEach { it(call) }
  }

  /** The newest call that is about to ring, ringing or talking; null once every call is over. */
  @Synchronized
  fun now(context: Context): Call? {
    if (!loaded) load(context)
    prune(context)
    return calls.lastOrNull()?.call
  }

  @Synchronized
  fun listen(listener: (Call) -> Unit) {
    listeners.add(listener)
  }

  @Synchronized
  fun stopListening(listener: (Call) -> Unit) {
    listeners.remove(listener)
  }

  private fun prune(context: Context) {
    if (calls.isEmpty()) return
    val inCall = inCall(context)
    val canReadLog = canReadLog(context)
    val next = calls.mapNotNull { seen ->
      val quietMs = SystemClock.elapsedRealtime() - seen.seenAtElapsedMs
      val over =
        when {
          System.currentTimeMillis() - seen.call.startedAtMs > MAX_CALL_MS -> true
          seen.logIdBefore != NO_LOG && canReadLog -> logged(context, seen) || (!inCall && quietMs > QUIET_CALL_MS)
          else -> !inCall && (seen.ringing || quietMs > RING_START_GRACE_MS)
        }
      when {
        over -> null
        inCall && !seen.ringing -> seen.copy(ringing = true)
        else -> seen
      }
    }
    if (next != calls) {
      calls = next
      save(context)
    }
  }

  private fun inCall(context: Context): Boolean {
    val mode = (context.getSystemService(Context.AUDIO_SERVICE) as AudioManager).mode
    return mode == AudioManager.MODE_RINGTONE ||
      mode == AudioManager.MODE_IN_CALL ||
      (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R && mode == AudioManager.MODE_CALL_SCREENING)
  }

  private fun canReadLog(context: Context) =
    ContextCompat.checkSelfPermission(context, Manifest.permission.READ_CALL_LOG) == PackageManager.PERMISSION_GRANTED

  private fun bootCount(context: Context) = Settings.Global.getInt(context.contentResolver, Settings.Global.BOOT_COUNT, 0)

  private fun newestLogId(context: Context): Long {
    if (!canReadLog(context)) return NO_LOG
    val uri = CallLog.Calls.CONTENT_URI.buildUpon().appendQueryParameter(CallLog.Calls.LIMIT_PARAM_KEY, "1").build()
    val cursor =
      try {
        context.contentResolver.query(uri, arrayOf(CallLog.Calls._ID), null, null, "${CallLog.Calls._ID} DESC")
      } catch (error: RuntimeException) {
        // A phone's own call log may refuse; the call is still noted, its end told by the audio mode.
        Log.w(TAG, "The call log could not be read; the end of this call is told by the audio mode", error)
        return NO_LOG
      }
    if (cursor == null) {
      Log.w(TAG, "The call log could not be read; the end of this call is told by the audio mode")
      return NO_LOG
    }
    return cursor.use { if (it.moveToFirst()) it.getLong(0) else 0L }
  }

  // The phone writes a call into its log when the call ends, so an entry for this number added after the
  // call was seen means it is over.
  private fun logged(context: Context, seen: Seen): Boolean {
    val cursor =
      try {
        context.contentResolver.query(
          CallLog.Calls.CONTENT_URI,
          arrayOf(CallLog.Calls.NUMBER),
          "${CallLog.Calls._ID} > ?",
          arrayOf(seen.logIdBefore.toString()),
          null
        )
      } catch (error: RuntimeException) {
        // This runs every few seconds while the app shows a call: a refusal must not break the screen.
        Log.w(TAG, "The call log could not be read; the end of a call waits for the phone to go quiet", error)
        return false
      }
    if (cursor == null) {
      Log.w(TAG, "The call log could not be read; the end of a call waits for the phone to go quiet")
      return false
    }
    // A hidden number comes as null or empty, so every row is read rather than stopping at the first one.
    return cursor.use {
      var found = false
      while (!found && it.moveToNext()) found = it.getString(0)?.let { phone -> sameNumber(phone, seen.call.phone) } == true
      found
    }
  }

  private fun sameNumber(a: String, b: String): Boolean {
    val left = a.filter(Char::isDigit).takeLast(MATCHED_DIGITS)
    return left.isNotEmpty() && left == b.filter(Char::isDigit).takeLast(MATCHED_DIGITS)
  }

  private fun store(context: Context) = context.applicationContext.getSharedPreferences(STORE, Context.MODE_PRIVATE)

  // commit, not apply: the system may close the app right after screening, before a write in the
  // background would land.
  private fun save(context: Context) {
    val json = JSONArray()
    calls.forEach { seen ->
      json.put(
        JSONObject()
          .put("phone", seen.call.phone)
          .put("startedAtMs", seen.call.startedAtMs)
          .put("seenAtElapsedMs", seen.seenAtElapsedMs)
          .put("bootCount", seen.bootCount)
          .put("logIdBefore", seen.logIdBefore)
          .put("ringing", seen.ringing)
      )
    }
    val editor = store(context).edit()
    if (calls.isEmpty()) editor.clear() else editor.putString(CALLS, json.toString())
    if (!editor.commit()) Log.w(TAG, "The calls could not be written; a closed app may lose the call on the line")
  }

  // A call stored before the phone restarted is over.
  private fun load(context: Context) {
    loaded = true
    val stored = store(context).getString(CALLS, null) ?: return
    val all =
      try {
        val json = JSONArray(stored)
        (0 until json.length())
          .map { json.getJSONObject(it) }
          .map {
            Seen(
              Call(it.getString("phone"), it.getLong("startedAtMs")),
              it.getLong("seenAtElapsedMs"),
              it.getInt("bootCount"),
              it.getLong("logIdBefore"),
              it.getBoolean("ringing")
            )
          }
      } catch (error: JSONException) {
        // Only this app writes the store, so this is a bug: the calls in it are dropped rather than
        // breaking "Зараз на лінії" for good, and it is logged.
        Log.e(TAG, "The stored calls could not be read; they are dropped", error)
        store(context).edit().clear().commit()
        return
      }
    calls = all.filter { it.bootCount == bootCount(context) }
    // The numbers of calls from before the restart leave the disk now, not with the next call.
    if (calls.size != all.size) save(context)
  }
}
