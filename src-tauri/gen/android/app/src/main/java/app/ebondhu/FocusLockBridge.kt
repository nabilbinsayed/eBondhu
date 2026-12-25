package app.ebondhu

import android.Manifest
import android.app.AppOpsManager
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.os.Process
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.provider.Settings
import android.webkit.JavascriptInterface
import androidx.core.content.ContextCompat
import org.json.JSONArray
import org.json.JSONObject

class FocusLockBridge(private val activity: MainActivity) {

  private val context: Context
    get() = activity.applicationContext

  @JavascriptInterface
  fun checkPermissions(): String {
    val usage = hasUsageStatsPermission()
    val overlay = Settings.canDrawOverlays(context)
    val notif = NotificationHelper.canPostNotifications(context)
    val camera = ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED
    val exactAlarm = NotificationHelper.canScheduleExact(context)
    val batteryUnrestricted = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
      val pm = context.getSystemService(Context.POWER_SERVICE) as? PowerManager
      pm?.isIgnoringBatteryOptimizations(context.packageName) ?: true
    } else {
      true
    }
    return JSONObject()
      .put("platform", "android")
      .put("usageStats", usage)
      .put("overlay", overlay)
      .put("notifications", notif)
      .put("camera", camera)
      .put("exactAlarm", exactAlarm)
      .put("batteryUnrestricted", batteryUnrestricted)
      .put("ready", usage && overlay)
      .toString()
  }

  @JavascriptInterface
  fun requestPermission(kind: String) {
    if (kind == "notifications") {
      activity.requestPostNotificationsPermission()
      return
    }
    val pkgUri = Uri.parse("package:${context.packageName}")
    val intent = when (kind) {
      "usage" -> Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS, pkgUri)
      "overlay" -> Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, pkgUri)
      "exact_alarm" -> if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, pkgUri)
      } else {
        Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, pkgUri)
      }
      "battery" -> if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
        Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)
      } else {
        Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, pkgUri)
      }
      else -> Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, pkgUri)
    }
    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    try {
      context.startActivity(intent)
    } catch (_: ActivityNotFoundException) {
      val fallback = when (kind) {
        "usage" -> Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS)
        else -> Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, pkgUri)
      }
      fallback.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      try { context.startActivity(fallback) } catch (_: Exception) { }
    }
  }

  @JavascriptInterface
  fun listLaunchableApps(): String {
    val pm = context.packageManager
    val mainIntent = Intent(Intent.ACTION_MAIN, null).apply {
      addCategory(Intent.CATEGORY_LAUNCHER)
    }
    val resolved = pm.queryIntentActivities(mainIntent, 0)
    val seen = HashSet<String>()
    val rows = mutableListOf<Pair<String, String>>()
    for (ri in resolved) {
      val pkg = ri.activityInfo?.packageName ?: continue
      if (pkg == context.packageName || !seen.add(pkg)) continue
      val label = ri.loadLabel(pm)?.toString()?.trim().orEmpty().ifEmpty { pkg }
      rows.add(label to pkg)
    }
    rows.sortBy { it.first.lowercase() }
    val arr = JSONArray()
    for ((label, pkg) in rows) {
      arr.put(JSONObject().put("label", label).put("packageName", pkg))
    }
    return arr.toString()
  }

  @JavascriptInterface
  fun startLock(configJson: String) {
    FocusLockService.persistConfig(context, configJson)
    val intent = Intent(context, FocusLockService::class.java).apply {
      action = FocusLockService.ACTION_START
      putExtra(FocusLockService.EXTRA_CONFIG, configJson)
    }
    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        context.startForegroundService(intent)
      } else {
        context.startService(intent)
      }
    } catch (_: Exception) {
      // Fallback: still schedule completion alarm so user gets notified.
      try {
        val obj = JSONObject(configJson)
        val endsAt = obj.optLong("endsAt", 0L)
        if (endsAt > System.currentTimeMillis()) {
          NotificationHelper.scheduleFocusDoneAlarm(
            context,
            endsAt,
            obj.optString("lang", "bn"),
            obj.optString("label", "")
          )
        }
      } catch (_: Exception) { }
    }
  }

  @JavascriptInterface
  fun stopLock() {
    FocusLockService.clearPersistedState(context)
    NotificationHelper.cancelFocusDoneAlarm(context)
    context.sendBroadcast(Intent(FocusLockService.ACTION_DISMISS_OVERLAY).setPackage(context.packageName))
    activity.stopService(Intent(activity, FocusLockService::class.java))
  }

  @JavascriptInterface
  fun getLockStats(): String {
    return FocusLockService.getLockStatsJson(context)
  }

  @JavascriptInterface
  fun setSystemBarStyle(isDark: Boolean) {
    activity.applySystemBarTheme(isDark)
  }

  @JavascriptInterface
  fun syncInsets() {
    activity.injectInsets()
  }

  @JavascriptInterface
  fun setKeepScreenOn(on: Boolean) {
    activity.setKeepScreenOn(on)
  }

  @JavascriptInterface
  fun haptic(kind: String) {
    try {
      val vibrator: Vibrator? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        val vm = context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager
        vm?.defaultVibrator
      } else {
        @Suppress("DEPRECATION")
        context.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
      }
      if (vibrator == null || !vibrator.hasVibrator()) return

      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        val effect = when (kind) {
          "success" -> VibrationEffect.createPredefined(VibrationEffect.EFFECT_HEAVY_CLICK)
          "warning" -> VibrationEffect.createPredefined(VibrationEffect.EFFECT_DOUBLE_CLICK)
          "medium" -> VibrationEffect.createPredefined(VibrationEffect.EFFECT_CLICK)
          else -> VibrationEffect.createPredefined(VibrationEffect.EFFECT_TICK)
        }
        vibrator.vibrate(effect)
      } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        val ms = when (kind) {
          "success" -> 28L
          "warning" -> 40L
          "medium" -> 18L
          else -> 10L
        }
        vibrator.vibrate(VibrationEffect.createOneShot(ms, VibrationEffect.DEFAULT_AMPLITUDE))
      } else {
        @Suppress("DEPRECATION")
        vibrator.vibrate(12L)
      }
    } catch (_: Exception) {
      // Ignore missing vibrator hardware
    }
  }

  @JavascriptInterface
  fun sendNotification(id: Int, channel: String, title: String, body: String, route: String) {
    NotificationHelper.showNotification(context, id, channel, title, body, route)
  }

  @JavascriptInterface
  fun scheduleAlarms(alarmsJson: String) {
    NotificationHelper.saveAndScheduleAlarms(context, alarmsJson)
  }

  @JavascriptInterface
  fun cancelAllReminders() {
    NotificationHelper.cancelAllReminderAlarms(context)
  }

  @JavascriptInterface
  fun soundStart(configJson: String) {
    val intent = Intent(context, AmbientSoundService::class.java).apply {
      action = AmbientSoundService.ACTION_START
      putExtra(AmbientSoundService.EXTRA_CONFIG, configJson)
    }
    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        context.startForegroundService(intent)
      } else {
        context.startService(intent)
      }
    } catch (_: Exception) { }
  }

  @JavascriptInterface
  fun soundUpdate(configJson: String) {
    val intent = Intent(context, AmbientSoundService::class.java).apply {
      action = AmbientSoundService.ACTION_UPDATE
      putExtra(AmbientSoundService.EXTRA_CONFIG, configJson)
    }
    try {
      context.startService(intent)
    } catch (_: Exception) { }
  }

  @JavascriptInterface
  fun soundStop() {
    val intent = Intent(context, AmbientSoundService::class.java).apply {
      action = AmbientSoundService.ACTION_STOP
    }
    try {
      context.startService(intent)
    } catch (_: Exception) {
      activity.stopService(Intent(activity, AmbientSoundService::class.java))
    }
  }

  @JavascriptInterface
  fun soundState(): String {
    return AmbientSoundService.getStateJson()
  }

  private fun hasUsageStatsPermission(): Boolean {
    val appOps = context.getSystemService(Context.APP_OPS_SERVICE) as? AppOpsManager ?: return false
    val mode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      @Suppress("DEPRECATION")
      appOps.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), context.packageName)
    } else {
      @Suppress("DEPRECATION")
      appOps.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), context.packageName)
    }
    return mode == AppOpsManager.MODE_ALLOWED
  }
}
