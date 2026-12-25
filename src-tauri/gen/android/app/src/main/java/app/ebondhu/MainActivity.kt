package app.ebondhu

import android.Manifest
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.view.WindowManager
import android.webkit.WebView
import androidx.activity.OnBackPressedCallback
import androidx.activity.enableEdgeToEdge
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import org.json.JSONObject

class MainActivity : TauriActivity() {

  companion object {
    private const val REQ_POST_NOTIF = 4101
    private const val PREFS_UI = "ebondhu_ui"
    private const val KEY_ASKED_NOTIF = "asked_notif"
  }

  private val mainHandler = Handler(Looper.getMainLooper())
  private var appWebView: WebView? = null
  private var pendingRoute: String? = null
  private var soundReceiverRegistered = false

  private val soundStoppedReceiver = object : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
      if (intent.action == AmbientSoundService.ACTION_SOUND_STOPPED) {
        val wv = appWebView ?: return
        runOnUiThread {
          wv.evaluateJavascript("window.dispatchEvent(new Event('eb-android-sound'));", null)
        }
      }
    }
  }

  private var safeTop = 0f
  private var safeBottom = 0f
  private var safeLeft = 0f
  private var safeRight = 0f
  private var imeBottom = 0f

  private val backCallback = object : OnBackPressedCallback(true) {
    override fun handleOnBackPressed() {
      val wv = appWebView
      if (wv == null) {
        moveTaskToBack(true)
        return
      }
      wv.evaluateJavascript("window.__ebHandleAndroidBack ? window.__ebHandleAndroidBack() : 'exit'") { raw ->
        if (raw != "\"handled\"") {
          moveTaskToBack(true)
        }
      }
    }
  }

  private fun installTopBackCallback() {
    backCallback.remove()
    onBackPressedDispatcher.addCallback(this, backCallback)
  }

  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)
    NotificationHelper.ensureChannels(this)

    val systemDark = (resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES
    applySystemBarTheme(systemDark)

    intent?.getStringExtra(NotificationHelper.EXTRA_ROUTE)?.let { route ->
      if (route.startsWith("#/")) pendingRoute = route
    }

    ViewCompat.setOnApplyWindowInsetsListener(window.decorView) { _, insets ->
      val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
      val ime = insets.getInsets(WindowInsetsCompat.Type.ime())
      val d = resources.displayMetrics.density.coerceAtLeast(1f)
      safeTop = bars.top / d
      safeBottom = bars.bottom / d
      safeLeft = bars.left / d
      safeRight = bars.right / d
      imeBottom = (ime.bottom / d - safeBottom).coerceAtLeast(0f)
      injectInsets()
      insets
    }

    installTopBackCallback()
    ContextCompat.registerReceiver(
      this,
      soundStoppedReceiver,
      IntentFilter(AmbientSoundService.ACTION_SOUND_STOPPED),
      ContextCompat.RECEIVER_NOT_EXPORTED
    )
    soundReceiverRegistered = true
  }

  override fun onDestroy() {
    if (soundReceiverRegistered) {
      try { unregisterReceiver(soundStoppedReceiver) } catch (_: Exception) { }
      soundReceiverRegistered = false
    }
    super.onDestroy()
  }

  override fun onWebViewCreate(webView: WebView) {
    super.onWebViewCreate(webView)
    appWebView = webView
    webView.addJavascriptInterface(FocusLockBridge(this), "EBondhuAndroid")
    installTopBackCallback()

    // Re-apply insets, back callback precedence (above Tauri's AppPlugin), and any deep-link route.
    mainHandler.post {
      installTopBackCallback()
      ViewCompat.requestApplyInsets(window.decorView)
      injectInsets()
      flushPendingRoute()
    }
    mainHandler.postDelayed({
      injectInsets()
      flushPendingRoute()
    }, 350L)
    mainHandler.postDelayed({
      installTopBackCallback()
    }, 500L)
    mainHandler.postDelayed({
      injectInsets()
      flushPendingRoute()
    }, 1000L)
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    setIntent(intent)
    intent.getStringExtra(NotificationHelper.EXTRA_ROUTE)?.let { route ->
      if (route.startsWith("#/")) {
        pendingRoute = route
        flushPendingRoute()
      }
    }
  }

  override fun onResume() {
    super.onResume()
    installTopBackCallback()
    mainHandler.post {
      injectInsets()
      dispatchPermsEvent()
      flushPendingRoute()
    }
  }

  override fun onRequestPermissionsResult(
    requestCode: Int,
    permissions: Array<out String>,
    grantResults: IntArray
  ) {
    super.onRequestPermissionsResult(requestCode, permissions, grantResults)
    if (requestCode == REQ_POST_NOTIF) {
      dispatchPermsEvent()
    }
  }

  fun applySystemBarTheme(isDark: Boolean) {
    runOnUiThread {
      val ctrl = WindowInsetsControllerCompat(window, window.decorView)
      ctrl.isAppearanceLightStatusBars = !isDark
      ctrl.isAppearanceLightNavigationBars = !isDark
    }
  }

  fun setKeepScreenOn(on: Boolean) {
    runOnUiThread {
      if (on) {
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
      } else {
        window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
      }
    }
  }

  fun injectInsets() {
    val wv = appWebView ?: return
    val top = safeTop
    val bottom = safeBottom
    val left = safeLeft
    val right = safeRight
    val ime = imeBottom
    val js = """
      (function(){
        var s = document.documentElement.style;
        s.setProperty('--safe-top', '${top}px');
        s.setProperty('--safe-bottom', '${bottom}px');
        s.setProperty('--safe-left', '${left}px');
        s.setProperty('--safe-right', '${right}px');
        s.setProperty('--ime-bottom', '${ime}px');
        document.documentElement.classList.toggle('ime-open', ${ime > 12f});
      })();
    """.trimIndent()
    runOnUiThread {
      wv.evaluateJavascript(js, null)
    }
  }

  fun requestPostNotificationsPermission() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
      dispatchPermsEvent()
      return
    }
    if (ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED) {
      dispatchPermsEvent()
      return
    }
    val prefs = getSharedPreferences(PREFS_UI, Context.MODE_PRIVATE)
    val askedBefore = prefs.getBoolean(KEY_ASKED_NOTIF, false)
    val canShowRationale = ActivityCompat.shouldShowRequestPermissionRationale(this, Manifest.permission.POST_NOTIFICATIONS)
    if (askedBefore && !canShowRationale) {
      openNotificationSettings()
      return
    }
    prefs.edit().putBoolean(KEY_ASKED_NOTIF, true).apply()
    runOnUiThread {
      ActivityCompat.requestPermissions(this, arrayOf(Manifest.permission.POST_NOTIFICATIONS), REQ_POST_NOTIF)
    }
  }

  private fun openNotificationSettings() {
    val intent = Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).apply {
      putExtra(Settings.EXTRA_APP_PACKAGE, packageName)
      addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    }
    try {
      startActivity(intent)
    } catch (_: Exception) {
      val fallback = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:$packageName")).apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      startActivity(fallback)
    }
  }

  private fun dispatchPermsEvent() {
    val wv = appWebView ?: return
    runOnUiThread {
      wv.evaluateJavascript("window.dispatchEvent(new Event('eb-android-perms'));", null)
    }
  }

  private fun flushPendingRoute() {
    val route = pendingRoute ?: return
    val wv = appWebView ?: return
    if (!route.startsWith("#/")) {
      pendingRoute = null
      return
    }
    val quoted = JSONObject.quote(route)
    pendingRoute = null
    runOnUiThread {
      wv.evaluateJavascript("if (window.location.hash !== $quoted) window.location.hash = $quoted;", null)
    }
  }
}
