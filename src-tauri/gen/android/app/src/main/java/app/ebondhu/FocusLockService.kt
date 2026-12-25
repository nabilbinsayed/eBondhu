package app.ebondhu

import android.app.Notification
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.provider.Settings
import android.view.inputmethod.InputMethodManager
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import org.json.JSONObject

class FocusLockService : Service() {

  companion object {
    const val ACTION_START = "app.ebondhu.FOCUS_LOCK_START"
    const val ACTION_STOP = "app.ebondhu.FOCUS_LOCK_STOP"
    const val ACTION_DISMISS_OVERLAY = "app.ebondhu.DISMISS_OVERLAY"
    const val EXTRA_CONFIG = "config"

    private const val PREFS_NAME = "ebondhu_focus_lock"
    private const val KEY_CONFIG = "config"
    private const val KEY_ENDS_AT = "ends_at"
    private const val KEY_BLOCKED_COUNT = "blocked_count"
    private const val KEY_LOCK_ENABLED = "lock_enabled"
    private const val KEY_COMPLETED_FOR = "completed_for"

    private val ALWAYS_SAFE = setOf(
      "app.ebondhu",
      "com.android.systemui",
      "com.android.dialer",
      "com.google.android.dialer",
      "com.samsung.android.dialer",
      "com.android.phone",
      "com.android.server.telecom",
      "com.android.emergency",
      "com.android.inputmethod.latin",
      "com.google.android.inputmethod.latin"
    )

    fun persistConfig(context: Context, configJson: String) {
      try {
        val obj = JSONObject(configJson)
        val endsAt = obj.optLong("endsAt", 0L)
        val lockEnabled = obj.optBoolean("lockEnabled", true)
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val prevEndsAt = prefs.getLong(KEY_ENDS_AT, 0L)
        val editor = prefs.edit()
          .putString(KEY_CONFIG, configJson)
          .putLong(KEY_ENDS_AT, endsAt)
          .putBoolean(KEY_LOCK_ENABLED, lockEnabled)
        if (prevEndsAt != endsAt) {
          editor.putInt(KEY_BLOCKED_COUNT, 0)
        }
        editor.apply()
      } catch (_: Exception) {
        // Ignore malformed config
      }
    }

    fun getPersistedConfig(context: Context): JSONObject? {
      val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
      val raw = prefs.getString(KEY_CONFIG, null) ?: return null
      return try { JSONObject(raw) } catch (_: Exception) { null }
    }

    fun clearPersistedState(context: Context) {
      context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        .edit()
        .remove(KEY_CONFIG)
        .remove(KEY_ENDS_AT)
        .remove(KEY_BLOCKED_COUNT)
        .remove(KEY_LOCK_ENABLED)
        .apply()
    }

    fun markSessionCompleted(context: Context, endsAt: Long): Boolean {
      val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
      if (endsAt > 0L && prefs.getLong(KEY_COMPLETED_FOR, 0L) == endsAt) {
        return false
      }
      prefs.edit()
        .putLong(KEY_COMPLETED_FOR, endsAt)
        .remove(KEY_CONFIG)
        .remove(KEY_ENDS_AT)
        .remove(KEY_LOCK_ENABLED)
        .apply()
      return true
    }

    fun getLockStatsJson(context: Context): String {
      val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
      val endsAt = prefs.getLong(KEY_ENDS_AT, 0L)
      val now = System.currentTimeMillis()
      val active = endsAt > now
      return JSONObject()
        .put("active", active)
        .put("endsAt", if (active) endsAt else 0L)
        .put("lockEnabled", if (active) prefs.getBoolean(KEY_LOCK_ENABLED, false) else false)
        .put("blockedCount", prefs.getInt(KEY_BLOCKED_COUNT, 0))
        .toString()
    }
  }

  private val handler = Handler(Looper.getMainLooper())
  private var endsAt: Long = 0L
  private var label: String = ""
  private var lang: String = "bn"
  private var isDark: Boolean = true
  private var phase: String = "focus"
  private var lockEnabled: Boolean = true
  private var mode: String = "blocklist"
  private var blockedPackages: Set<String> = emptySet()
  private var allowedPackages: Set<String> = ALWAYS_SAFE
  private var homePackages: Set<String> = emptySet()
  private var imePackages: Set<String> = emptySet()

  private var currentForegroundPkg: String? = null
  private var lastEventQueryMs: Long = 0L
  private var lastBlockedTrigger: Long = 0L
  private var blockedCount: Int = 0
  private var screenOn: Boolean = true
  private var receiverRegistered: Boolean = false

  private val screenReceiver = object : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
      when (intent.action) {
        Intent.ACTION_SCREEN_OFF -> {
          screenOn = false
          handler.removeCallbacks(ticker)
        }
        Intent.ACTION_SCREEN_ON -> {
          screenOn = true
          // Force a wide lookback query immediately on screen wake/unlock.
          lastEventQueryMs = 0L
          if (endsAt > System.currentTimeMillis() && lockEnabled) {
            handler.removeCallbacks(ticker)
            handler.post(ticker)
          }
        }
      }
    }
  }

  private val ticker = object : Runnable {
    override fun run() {
      val now = System.currentTimeMillis()
      if (endsAt <= now) {
        onTimerFinished()
        return
      }
      if (!lockEnabled) {
        // Keep checking expiry every second even when lock enforcement is off.
        handler.postDelayed(this, 1000L)
        return
      }
      val pm = getSystemService(Context.POWER_SERVICE) as? PowerManager
      if (screenOn && (pm == null || pm.isInteractive)) {
        checkForegroundApp(now)
      }
      handler.postDelayed(this, 600L)
    }
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onCreate() {
    super.onCreate()
    NotificationHelper.ensureChannels(this)
    val filter = IntentFilter().apply {
      addAction(Intent.ACTION_SCREEN_ON)
      addAction(Intent.ACTION_SCREEN_OFF)
    }
    ContextCompat.registerReceiver(this, screenReceiver, filter, ContextCompat.RECEIVER_NOT_EXPORTED)
    receiverRegistered = true
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    if (intent?.action == ACTION_STOP) {
      handler.removeCallbacks(ticker)
      NotificationHelper.cancelFocusDoneAlarm(this)
      clearPersistedState(this)
      sendBroadcast(Intent(ACTION_DISMISS_OVERLAY).setPackage(packageName))
      stopForeground(STOP_FOREGROUND_REMOVE)
      stopSelf()
      return START_NOT_STICKY
    }

    val raw = intent?.getStringExtra(EXTRA_CONFIG)
      ?: getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE).getString(KEY_CONFIG, null)

    if (raw.isNullOrBlank()) {
      stopSelf()
      return START_NOT_STICKY
    }

    if (!applyConfig(raw)) {
      clearPersistedState(this)
      stopSelf()
      return START_NOT_STICKY
    }

    val now = System.currentTimeMillis()
    if (endsAt <= now) {
      clearPersistedState(this)
      stopSelf()
      return START_NOT_STICKY
    }

    persistConfig(this, raw)
    blockedCount = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE).getInt(KEY_BLOCKED_COUNT, 0)
    homePackages = resolveHomePackages()
    imePackages = resolveImePackages()
    lastEventQueryMs = 0L

    val pm = getSystemService(Context.POWER_SERVICE) as? PowerManager
    screenOn = pm?.isInteractive ?: true

    val notif = buildNotification()
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
      startForeground(NotificationHelper.FOCUS_LOCK_NOTIF_ID, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
    } else {
      startForeground(NotificationHelper.FOCUS_LOCK_NOTIF_ID, notif)
    }

    NotificationHelper.scheduleFocusDoneAlarm(this, endsAt, lang, label)
    handler.removeCallbacks(ticker)
    handler.post(ticker)
    return START_STICKY
  }

  override fun onDestroy() {
    handler.removeCallbacks(ticker)
    if (receiverRegistered) {
      try { unregisterReceiver(screenReceiver) } catch (_: Exception) { }
      receiverRegistered = false
    }
    super.onDestroy()
  }

  private fun applyConfig(raw: String): Boolean {
    return try {
      val obj = JSONObject(raw)
      endsAt = obj.optLong("endsAt", 0L)
      label = obj.optString("label", "")
      lang = obj.optString("lang", "bn")
      isDark = obj.optBoolean("isDark", true)
      phase = obj.optString("phase", "focus")
      lockEnabled = obj.optBoolean("lockEnabled", true) && phase == "focus"
      mode = obj.optString("mode", "blocklist")

      val blk = HashSet<String>()
      obj.optJSONArray("blockedPackages")?.let { arr ->
        for (i in 0 until arr.length()) {
          val p = arr.optString(i)
          if (p.isNotBlank()) blk.add(p)
        }
      }
      blockedPackages = blk

      val alw = HashSet(ALWAYS_SAFE)
      obj.optJSONArray("allowedPackages")?.let { arr ->
        for (i in 0 until arr.length()) {
          val p = arr.optString(i)
          if (p.isNotBlank()) alw.add(p)
        }
      }
      allowedPackages = alw
      true
    } catch (_: Exception) {
      false
    }
  }

  private fun onTimerFinished() {
    handler.removeCallbacks(ticker)
    if (markSessionCompleted(this, endsAt)) {
      val title = if (phase == "break") {
        if (lang == "bn") "eBondhu · বিরতি শেষ" else "eBondhu · Break over"
      } else {
        if (lang == "bn") "eBondhu · ফোকাস সেশন শেষ" else "eBondhu · Focus done"
      }
      val body = if (label.isNotBlank()) {
        label
      } else if (phase == "break") {
        if (lang == "bn") "আবার শুরু করার সময় হয়েছে।" else "Ready for the next focus block."
      } else if (lang == "bn") {
        "এখন ছোট বিরতি নিন।"
      } else {
        "Time for a short break."
      }
      NotificationHelper.showNotification(
        this,
        NotificationHelper.FOCUS_DONE_NOTIF_ID,
        NotificationHelper.CHANNEL_FOCUS_DONE,
        title,
        body,
        "#/tools/focus"
      )
    }
    NotificationHelper.cancelFocusDoneAlarm(this)
    sendBroadcast(Intent(ACTION_DISMISS_OVERLAY).setPackage(packageName))
    stopForeground(STOP_FOREGROUND_REMOVE)
    stopSelf()
  }

  private fun checkForegroundApp(now: Long) {
    val usm = getSystemService(Context.USAGE_STATS_SERVICE) as? UsageStatsManager ?: return
    val begin = if (lastEventQueryMs == 0L) {
      now - 60_000L
    } else {
      maxOf(lastEventQueryMs - 1_000L, now - 10_000L)
    }

    var latestPkg: String? = null
    try {
      val events = usm.queryEvents(begin, now)
      val ev = UsageEvents.Event()
      while (events.hasNextEvent()) {
        events.getNextEvent(ev)
        @Suppress("DEPRECATION")
        if (ev.eventType == UsageEvents.Event.ACTIVITY_RESUMED ||
          ev.eventType == UsageEvents.Event.MOVE_TO_FOREGROUND
        ) {
          latestPkg = ev.packageName
        }
      }
    } catch (_: Exception) {
      return
    }
    lastEventQueryMs = now

    if (latestPkg != null) {
      currentForegroundPkg = latestPkg
    } else if (currentForegroundPkg == null) {
      // Fallback when screen was just unlocked or app was already foregrounded >60s ago.
      try {
        val stats = usm.queryUsageStats(UsageStatsManager.INTERVAL_DAILY, now - 300_000L, now)
        val top = stats?.maxByOrNull { it.lastTimeUsed }
        if (top != null && top.lastTimeUsed > now - 300_000L) {
          currentForegroundPkg = top.packageName
        }
      } catch (_: Exception) {
        // Ignore
      }
    }

    val pkg = currentForegroundPkg ?: return
    if (pkg in ALWAYS_SAFE || pkg in homePackages || pkg in imePackages) return

    val shouldBlock = if (mode == "allowlist") {
      pkg !in allowedPackages
    } else {
      pkg in blockedPackages
    }

    if (shouldBlock && now - lastBlockedTrigger > 1200L && Settings.canDrawOverlays(this)) {
      lastBlockedTrigger = now
      blockedCount += 1
      getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        .edit()
        .putInt(KEY_BLOCKED_COUNT, blockedCount)
        .apply()
      updateOngoingNotification()

      val overlay = Intent(this, FocusOverlayActivity::class.java).apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        putExtra("endsAt", endsAt)
        putExtra("label", label)
        putExtra("blockedPkg", pkg)
        putExtra("lang", lang)
        putExtra("isDark", isDark)
        putExtra("blockedCount", blockedCount)
      }
      startActivity(overlay)
    }
  }

  private fun resolveHomePackages(): Set<String> {
    val homeIntent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)
    val resolved = packageManager.queryIntentActivities(homeIntent, 0)
    return resolved.mapNotNull { it.activityInfo?.packageName }.toSet()
  }

  private fun resolveImePackages(): Set<String> {
    return try {
      val imm = getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager ?: return emptySet()
      imm.enabledInputMethodList.mapNotNull { it.packageName }.toSet()
    } catch (_: Exception) {
      emptySet()
    }
  }

  private fun updateOngoingNotification() {
    val nm = getSystemService(NotificationManager::class.java) ?: return
    nm.notify(NotificationHelper.FOCUS_LOCK_NOTIF_ID, buildNotification())
  }

  private fun toBanglaDigits(s: String): String = buildString(s.length) {
    for (ch in s) {
      append(if (ch in '0'..'9') ('০' + (ch - '0')) else ch)
    }
  }

  private fun buildNotification(): Notification {
    val openIntent = Intent(this, MainActivity::class.java).apply {
      addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP)
      putExtra(NotificationHelper.EXTRA_ROUTE, "#/tools/focus")
    }
    val pi = PendingIntent.getActivity(
      this,
      NotificationHelper.FOCUS_LOCK_NOTIF_ID,
      openIntent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )

    val title = when {
      phase == "break" -> if (lang == "bn") "eBondhu · বিরতি চলছে" else "eBondhu · Break running"
      lockEnabled -> if (lang == "bn") "eBondhu · ফোকাস লক চালু" else "eBondhu · Focus Lock active"
      else -> if (lang == "bn") "eBondhu · ফোকাস চলছে" else "eBondhu · Focus running"
    }

    val parts = mutableListOf<String>()
    if (label.isNotBlank()) parts.add(label)
    if (blockedCount > 0 && lockEnabled) {
      parts.add(if (lang == "bn") "${toBanglaDigits(blockedCount.toString())} বার আটকানো হয়েছে" else "Blocked $blockedCount×")
    }
    val content = if (parts.isNotEmpty()) {
      parts.joinToString(" · ")
    } else if (lang == "bn") {
      "টাইমার দেখতে ট্যাপ করুন"
    } else {
      "Tap to open timer"
    }

    return NotificationCompat.Builder(this, NotificationHelper.CHANNEL_FOCUS_LOCK)
      .setSmallIcon(R.mipmap.ic_launcher)
      .setContentTitle(title)
      .setContentText(content)
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setUsesChronometer(true)
      .setChronometerCountDown(true)
      .setWhen(endsAt)
      .setShowWhen(true)
      .setContentIntent(pi)
      .build()
  }
}
