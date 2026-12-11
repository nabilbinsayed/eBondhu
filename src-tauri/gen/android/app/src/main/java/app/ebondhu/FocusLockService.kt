package app.ebondhu

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.provider.Settings
import androidx.core.app.NotificationCompat
import org.json.JSONObject

class FocusLockService : Service() {

  companion object {
    const val ACTION_START = "app.ebondhu.FOCUS_LOCK_START"
    const val ACTION_STOP = "app.ebondhu.FOCUS_LOCK_STOP"
    const val EXTRA_CONFIG = "config"
    private const val CHANNEL_ID = "ebondhu_focus_lock"
    private const val NOTIF_ID = 47831

    private val ALWAYS_SAFE = setOf(
      "app.ebondhu",
      "com.android.systemui",
      "com.android.dialer",
      "com.google.android.dialer",
      "com.samsung.android.dialer",
      "com.android.phone",
      "com.android.server.telecom",
      "com.android.emergency"
    )
  }

  private val handler = Handler(Looper.getMainLooper())
  private var endsAt: Long = 0L
  private var label: String = ""
  private var mode: String = "blocklist"
  private var blockedPackages: Set<String> = emptySet()
  private var allowedPackages: Set<String> = ALWAYS_SAFE
  private var lastBlockedTrigger: Long = 0L

  private val ticker = object : Runnable {
    override fun run() {
      val now = System.currentTimeMillis()
      if (endsAt <= now) {
        stopSelf()
        return
      }
      val pm = getSystemService(Context.POWER_SERVICE) as? PowerManager
      if (pm == null || pm.isInteractive) {
        checkForegroundApp(now)
      }
      handler.postDelayed(this, 600L)
    }
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    if (intent?.action == ACTION_STOP) {
      handler.removeCallbacks(ticker)
      stopForeground(STOP_FOREGROUND_REMOVE)
      stopSelf()
      return START_NOT_STICKY
    }

    val raw = intent?.getStringExtra(EXTRA_CONFIG)
    if (raw.isNullOrBlank()) {
      stopSelf()
      return START_NOT_STICKY
    }

    try {
      val obj = JSONObject(raw)
      endsAt = obj.optLong("endsAt", 0L)
      label = obj.optString("label", "")
      mode = obj.optString("mode", "blocklist")
      val blk = HashSet<String>()
      obj.optJSONArray("blockedPackages")?.let { arr ->
        for (i in 0 until arr.length()) blk.add(arr.optString(i))
      }
      blockedPackages = blk

      val alw = HashSet(ALWAYS_SAFE)
      obj.optJSONArray("allowedPackages")?.let { arr ->
        for (i in 0 until arr.length()) alw.add(arr.optString(i))
      }
      allowedPackages = alw
    } catch (_: Exception) {
      stopSelf()
      return START_NOT_STICKY
    }

    ensureChannel()
    val notif = buildNotification()
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
      startForeground(NOTIF_ID, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
    } else {
      startForeground(NOTIF_ID, notif)
    }
    handler.removeCallbacks(ticker)
    handler.post(ticker)
    return START_STICKY
  }

  override fun onDestroy() {
    handler.removeCallbacks(ticker)
    super.onDestroy()
  }

  private fun checkForegroundApp(now: Long) {
    val usm = getSystemService(Context.USAGE_STATS_SERVICE) as? UsageStatsManager ?: return
    val events = usm.queryEvents(now - 5_000L, now)
    val ev = UsageEvents.Event()
    var foregroundPkg: String? = null
    while (events.hasNextEvent()) {
      events.getNextEvent(ev)
      if (ev.eventType == UsageEvents.Event.ACTIVITY_RESUMED) {
        foregroundPkg = ev.packageName
      }
    }
    val pkg = foregroundPkg ?: return
    if (pkg in ALWAYS_SAFE || isHomeLauncher(pkg)) return

    val shouldBlock = if (mode == "allowlist") {
      pkg !in allowedPackages
    } else {
      pkg in blockedPackages
    }

    if (shouldBlock && now - lastBlockedTrigger > 1200L && Settings.canDrawOverlays(this)) {
      lastBlockedTrigger = now
      val overlay = Intent(this, FocusOverlayActivity::class.java).apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        putExtra("endsAt", endsAt)
        putExtra("label", label)
        putExtra("blockedPkg", pkg)
      }
      startActivity(overlay)
    }
  }

  private fun isHomeLauncher(pkg: String): Boolean {
    val homeIntent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)
    val resolved = packageManager.resolveActivity(homeIntent, 0)
    return resolved?.activityInfo?.packageName == pkg
  }

  private fun ensureChannel() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val nm = getSystemService(NotificationManager::class.java)
      val ch = NotificationChannel(CHANNEL_ID, "Focus Lock", NotificationManager.IMPORTANCE_LOW).apply {
        description = "Active focus session lock"
        setShowBadge(false)
      }
      nm?.createNotificationChannel(ch)
    }
  }

  private fun buildNotification(): Notification {
    val openIntent = Intent(this, MainActivity::class.java).apply {
      addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP)
    }
    val pi = PendingIntent.getActivity(
      this,
      0,
      openIntent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )
    val minsLeft = ((endsAt - System.currentTimeMillis()).coerceAtLeast(0L) / 60_000L) + 1
    val content = if (label.isNotBlank()) "$label · ~${minsLeft}m left" else "~${minsLeft}m left"
    return NotificationCompat.Builder(this, CHANNEL_ID)
      .setSmallIcon(R.mipmap.ic_launcher)
      .setContentTitle("eBondhu · Focus Lock active")
      .setContentText(content)
      .setOngoing(true)
      .setContentIntent(pi)
      .build()
  }
}
