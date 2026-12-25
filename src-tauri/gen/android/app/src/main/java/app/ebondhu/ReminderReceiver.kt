package app.ebondhu

import android.Manifest
import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import org.json.JSONArray
import org.json.JSONObject

object NotificationHelper {
  const val CHANNEL_FOCUS_LOCK = "ebondhu_focus_lock"
  const val CHANNEL_FOCUS_DONE = "ebondhu_focus_done"
  const val CHANNEL_REMINDERS = "ebondhu_reminders"
  const val CHANNEL_SALAT = "ebondhu_salat"
  const val CHANNEL_SOUNDS = "ebondhu_sounds"

  const val FOCUS_LOCK_NOTIF_ID = 47831
  const val FOCUS_DONE_NOTIF_ID = 47832
  const val FOCUS_DONE_ALARM_ID = 47833
  const val SOUND_NOTIF_ID = 47834

  private const val PREFS_REMINDERS = "ebondhu_reminders"
  private const val KEY_ALARMS_JSON = "alarms_json"

  const val EXTRA_ID = "notif_id"
  const val EXTRA_CHANNEL = "channel"
  const val EXTRA_TITLE = "title"
  const val EXTRA_BODY = "body"
  const val EXTRA_ROUTE = "route"
  const val EXTRA_REPEAT_DAILY = "repeat_daily"
  const val EXTRA_TRIGGER_AT = "trigger_at"
  const val EXTRA_IS_FOCUS_DONE = "is_focus_done"
  const val EXTRA_LANG = "lang"
  const val EXTRA_LABEL = "label"

  fun ensureChannels(context: Context) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val nm = context.getSystemService(NotificationManager::class.java) ?: return

    val lockCh = NotificationChannel(
      CHANNEL_FOCUS_LOCK,
      "Focus Lock",
      NotificationManager.IMPORTANCE_LOW
    ).apply {
      description = "Ongoing focus timer and app lock status"
      setShowBadge(false)
    }

    val doneCh = NotificationChannel(
      CHANNEL_FOCUS_DONE,
      "Focus session complete",
      NotificationManager.IMPORTANCE_HIGH
    ).apply {
      description = "Alerts when a focus session finishes"
      enableVibration(true)
    }

    val remCh = NotificationChannel(
      CHANNEL_REMINDERS,
      "Reminders",
      NotificationManager.IMPORTANCE_DEFAULT
    ).apply {
      description = "Daily check-in and upcoming study deadline nudges"
    }

    val salatCh = NotificationChannel(
      CHANNEL_SALAT,
      "Salat waqt times",
      NotificationManager.IMPORTANCE_HIGH
    ).apply {
      description = "Offline prayer time reminders"
      enableVibration(true)
    }

    val soundsCh = NotificationChannel(
      CHANNEL_SOUNDS,
      "Ambient sounds",
      NotificationManager.IMPORTANCE_LOW
    ).apply {
      description = "Background ambient soundscapes and sleep timer"
      setShowBadge(false)
    }

    nm.createNotificationChannels(listOf(lockCh, doneCh, remCh, salatCh, soundsCh))
  }

  fun canPostNotifications(context: Context): Boolean {
    return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED
    } else {
      true
    }
  }

  fun canScheduleExact(context: Context): Boolean {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return true
    val am = context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return false
    return am.canScheduleExactAlarms()
  }

  fun showNotification(
    context: Context,
    id: Int,
    channel: String,
    title: String,
    body: String,
    route: String = "#/"
  ) {
    ensureChannels(context)
    if (!canPostNotifications(context)) return

    val safeChannel = when (channel) {
      CHANNEL_FOCUS_DONE, CHANNEL_REMINDERS, CHANNEL_SALAT, CHANNEL_FOCUS_LOCK -> channel
      else -> CHANNEL_REMINDERS
    }

    val openIntent = Intent(context, MainActivity::class.java).apply {
      addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP)
      if (route.isNotBlank()) putExtra(EXTRA_ROUTE, route)
    }
    val pi = PendingIntent.getActivity(
      context,
      id,
      openIntent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )

    val priority = when (safeChannel) {
      CHANNEL_FOCUS_DONE, CHANNEL_SALAT -> NotificationCompat.PRIORITY_HIGH
      CHANNEL_FOCUS_LOCK -> NotificationCompat.PRIORITY_LOW
      else -> NotificationCompat.PRIORITY_DEFAULT
    }

    val notif = NotificationCompat.Builder(context, safeChannel)
      .setSmallIcon(R.mipmap.ic_launcher)
      .setContentTitle(title)
      .setContentText(body)
      .setStyle(NotificationCompat.BigTextStyle().bigText(body))
      .setAutoCancel(true)
      .setPriority(priority)
      .setContentIntent(pi)
      .build()

    val nm = context.getSystemService(NotificationManager::class.java)
    nm?.notify(id, notif)
  }

  private fun setAlarm(context: Context, requestCode: Int, triggerAtMs: Long, intent: Intent) {
    val am = context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return
    val pi = PendingIntent.getBroadcast(
      context,
      requestCode,
      intent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )
    try {
      if (canScheduleExact(context)) {
        am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, pi)
      } else {
        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, pi)
      }
    } catch (_: SecurityException) {
      am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, pi)
    }
  }

  private fun cancelAlarmById(context: Context, requestCode: Int) {
    val am = context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return
    val intent = Intent(context, ReminderReceiver::class.java)
    val pi = PendingIntent.getBroadcast(
      context,
      requestCode,
      intent,
      PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE
    )
    if (pi != null) {
      am.cancel(pi)
      pi.cancel()
    }
  }

  fun scheduleFocusDoneAlarm(context: Context, endsAtMs: Long, lang: String, label: String) {
    if (endsAtMs <= System.currentTimeMillis()) return
    val intent = Intent(context, ReminderReceiver::class.java).apply {
      putExtra(EXTRA_IS_FOCUS_DONE, true)
      putExtra(EXTRA_LANG, lang)
      putExtra(EXTRA_LABEL, label)
      putExtra(EXTRA_TRIGGER_AT, endsAtMs)
    }
    setAlarm(context, FOCUS_DONE_ALARM_ID, endsAtMs, intent)
  }

  fun cancelFocusDoneAlarm(context: Context) {
    cancelAlarmById(context, FOCUS_DONE_ALARM_ID)
  }

  fun saveAndScheduleAlarms(context: Context, alarmsJson: String) {
    val prefs = context.getSharedPreferences(PREFS_REMINDERS, Context.MODE_PRIVATE)
    // Cancel any previously registered alarm IDs first.
    cancelRegisteredAlarms(context, prefs.getString(KEY_ALARMS_JSON, "[]") ?: "[]")

    val now = System.currentTimeMillis()
    val kept = JSONArray()
    try {
      val arr = JSONArray(alarmsJson)
      for (i in 0 until arr.length()) {
        val obj = arr.optJSONObject(i) ?: continue
        val id = obj.optInt("id", 0)
        val triggerAt = obj.optLong("triggerAt", 0L)
        val title = obj.optString("title", "")
        val body = obj.optString("body", "")
        val channel = obj.optString("channel", CHANNEL_REMINDERS)
        val route = obj.optString("route", "#/")
        val repeatDaily = obj.optBoolean("repeatDaily", false)
        if (id == 0 || id == FOCUS_DONE_ALARM_ID || title.isBlank()) continue

        var nextAt = triggerAt
        if (repeatDaily) {
          while (nextAt <= now + 5_000L) nextAt += 86_400_000L
        } else if (nextAt <= now + 5_000L) {
          continue
        }

        val saved = JSONObject()
          .put("id", id)
          .put("triggerAt", nextAt)
          .put("title", title)
          .put("body", body)
          .put("channel", channel)
          .put("route", route)
          .put("repeatDaily", repeatDaily)
        kept.put(saved)

        val intent = Intent(context, ReminderReceiver::class.java).apply {
          putExtra(EXTRA_ID, id)
          putExtra(EXTRA_CHANNEL, channel)
          putExtra(EXTRA_TITLE, title)
          putExtra(EXTRA_BODY, body)
          putExtra(EXTRA_ROUTE, route)
          putExtra(EXTRA_REPEAT_DAILY, repeatDaily)
          putExtra(EXTRA_TRIGGER_AT, nextAt)
        }
        setAlarm(context, id, nextAt, intent)
      }
    } catch (_: Exception) {
      // Ignore malformed JSON
    }
    prefs.edit().putString(KEY_ALARMS_JSON, kept.toString()).apply()
  }

  fun cancelAllReminderAlarms(context: Context) {
    val prefs = context.getSharedPreferences(PREFS_REMINDERS, Context.MODE_PRIVATE)
    cancelRegisteredAlarms(context, prefs.getString(KEY_ALARMS_JSON, "[]") ?: "[]")
    prefs.edit().remove(KEY_ALARMS_JSON).apply()
  }

  fun rescheduleAllFromPrefs(context: Context) {
    val prefs = context.getSharedPreferences(PREFS_REMINDERS, Context.MODE_PRIVATE)
    val raw = prefs.getString(KEY_ALARMS_JSON, "[]") ?: "[]"
    saveAndScheduleAlarms(context, raw)
  }

  private fun cancelRegisteredAlarms(context: Context, json: String) {
    try {
      val arr = JSONArray(json)
      for (i in 0 until arr.length()) {
        val obj = arr.optJSONObject(i) ?: continue
        val id = obj.optInt("id", 0)
        if (id != 0) cancelAlarmById(context, id)
      }
    } catch (_: Exception) {
      // Ignore
    }
  }
}

class ReminderReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    NotificationHelper.ensureChannels(context)

    if (intent.getBooleanExtra(NotificationHelper.EXTRA_IS_FOCUS_DONE, false)) {
      val lang = intent.getStringExtra(NotificationHelper.EXTRA_LANG) ?: "bn"
      val label = intent.getStringExtra(NotificationHelper.EXTRA_LABEL).orEmpty()
      val triggerAt = intent.getLongExtra(NotificationHelper.EXTRA_TRIGGER_AT, 0L)
      if (FocusLockService.markSessionCompleted(context, triggerAt)) {
        val title = if (lang == "bn") "eBondhu · ফোকাস সেশন শেষ" else "eBondhu · Focus done"
        val body = if (label.isNotBlank()) {
          label
        } else if (lang == "bn") {
          "এখন ছোট বিরতি নিন।"
        } else {
          "Time for a short break."
        }
        NotificationHelper.showNotification(
          context,
          NotificationHelper.FOCUS_DONE_NOTIF_ID,
          NotificationHelper.CHANNEL_FOCUS_DONE,
          title,
          body,
          "#/tools/focus"
        )
        context.sendBroadcast(Intent(FocusLockService.ACTION_DISMISS_OVERLAY).setPackage(context.packageName))
        context.stopService(Intent(context, FocusLockService::class.java))
      }
      return
    }

    val id = intent.getIntExtra(NotificationHelper.EXTRA_ID, 0)
    val channel = intent.getStringExtra(NotificationHelper.EXTRA_CHANNEL) ?: NotificationHelper.CHANNEL_REMINDERS
    val title = intent.getStringExtra(NotificationHelper.EXTRA_TITLE).orEmpty()
    val body = intent.getStringExtra(NotificationHelper.EXTRA_BODY).orEmpty()
    val route = intent.getStringExtra(NotificationHelper.EXTRA_ROUTE) ?: "#/"
    val repeatDaily = intent.getBooleanExtra(NotificationHelper.EXTRA_REPEAT_DAILY, false)
    val triggerAt = intent.getLongExtra(NotificationHelper.EXTRA_TRIGGER_AT, System.currentTimeMillis())

    if (id != 0 && title.isNotBlank()) {
      NotificationHelper.showNotification(context, id, channel, title, body, route)
    }

    if (repeatDaily && id != 0) {
      val nextAt = triggerAt + 86_400_000L
      val nextIntent = Intent(context, ReminderReceiver::class.java).apply {
        putExtra(NotificationHelper.EXTRA_ID, id)
        putExtra(NotificationHelper.EXTRA_CHANNEL, channel)
        putExtra(NotificationHelper.EXTRA_TITLE, title)
        putExtra(NotificationHelper.EXTRA_BODY, body)
        putExtra(NotificationHelper.EXTRA_ROUTE, route)
        putExtra(NotificationHelper.EXTRA_REPEAT_DAILY, true)
        putExtra(NotificationHelper.EXTRA_TRIGGER_AT, nextAt)
      }
      val am = context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return
      val pi = PendingIntent.getBroadcast(
        context,
        id,
        nextIntent,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
      )
      try {
        if (NotificationHelper.canScheduleExact(context)) {
          am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, nextAt, pi)
        } else {
          am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, nextAt, pi)
        }
      } catch (_: SecurityException) {
        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, nextAt, pi)
      }
    }
  }
}
