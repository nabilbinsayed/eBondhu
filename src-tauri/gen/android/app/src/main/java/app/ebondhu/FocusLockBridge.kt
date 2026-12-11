package app.ebondhu

import android.Manifest
import android.app.AppOpsManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Process
import android.provider.Settings
import android.webkit.JavascriptInterface
import androidx.core.content.ContextCompat
import org.json.JSONArray
import org.json.JSONObject

class FocusLockBridge(private val context: Context) {

  @JavascriptInterface
  fun checkPermissions(): String {
    val usage = hasUsageStatsPermission()
    val overlay = Settings.canDrawOverlays(context)
    val notif = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED
    } else {
      true
    }
    return JSONObject()
      .put("platform", "android")
      .put("usageStats", usage)
      .put("overlay", overlay)
      .put("notifications", notif)
      .put("ready", usage && overlay)
      .toString()
  }

  @JavascriptInterface
  fun requestPermission(kind: String) {
    val intent = when (kind) {
      "usage" -> Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS)
      "overlay" -> Intent(
        Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
        Uri.parse("package:${context.packageName}")
      )
      else -> Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:${context.packageName}"))
    }
    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    context.startActivity(intent)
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
    val intent = Intent(context, FocusLockService::class.java).apply {
      action = FocusLockService.ACTION_START
      putExtra(FocusLockService.EXTRA_CONFIG, configJson)
    }
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      context.startForegroundService(intent)
    } else {
      context.startService(intent)
    }
  }

  @JavascriptInterface
  fun stopLock() {
    val intent = Intent(context, FocusLockService::class.java).apply {
      action = FocusLockService.ACTION_STOP
    }
    context.startService(intent)
  }

  private fun hasUsageStatsPermission(): Boolean {
    val appOps = context.getSystemService(Context.APP_OPS_SERVICE) as? AppOpsManager ?: return false
    val mode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      appOps.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), context.packageName)
    } else {
      @Suppress("DEPRECATION")
      appOps.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), context.packageName)
    }
    return mode == AppOpsManager.MODE_ALLOWED
  }
}
