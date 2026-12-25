package app.ebondhu

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build

class BootReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action != Intent.ACTION_BOOT_COMPLETED) return
    NotificationHelper.ensureChannels(context)
    NotificationHelper.rescheduleAllFromPrefs(context)

    val saved = FocusLockService.getPersistedConfig(context) ?: return
    val endsAt = saved.optLong("endsAt", 0L)
    if (endsAt > System.currentTimeMillis()) {
      val svc = Intent(context, FocusLockService::class.java).apply {
        action = FocusLockService.ACTION_START
        putExtra(FocusLockService.EXTRA_CONFIG, saved.toString())
      }
      try {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
          context.startForegroundService(svc)
        } else {
          context.startService(svc)
        }
      } catch (_: Exception) {
        // Android 12+ may restrict FGS start from boot in some modes; keep alarm fallback.
        NotificationHelper.scheduleFocusDoneAlarm(
          context,
          endsAt,
          saved.optString("lang", "bn"),
          saved.optString("label", "")
        )
      }
    } else {
      FocusLockService.clearPersistedState(context)
    }
  }
}
