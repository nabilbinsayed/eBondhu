package app.ebondhu

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import androidx.activity.OnBackPressedCallback
import androidx.activity.enableEdgeToEdge
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat

class FocusOverlayActivity : AppCompatActivity() {

  private val handler = Handler(Looper.getMainLooper())
  private var endsAt: Long = 0L
  private var sessionLabel: String = ""
  private var blockedPkg: String = ""
  private var lang: String = "bn"
  private var isDark: Boolean = true
  private var blockedCount: Int = 0
  private var dismissRegistered: Boolean = false

  private lateinit var rootView: LinearLayout
  private lateinit var eyebrowView: TextView
  private lateinit var headingView: TextView
  private lateinit var timerView: TextView
  private lateinit var badgeView: TextView
  private lateinit var subView: TextView
  private lateinit var backBtn: Button
  private lateinit var homeBtn: Button

  private val dismissReceiver = object : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
      if (intent.action == FocusLockService.ACTION_DISMISS_OVERLAY) {
        finish()
      }
    }
  }

  private val countdown = object : Runnable {
    override fun run() {
      val leftSec = ((endsAt - System.currentTimeMillis()).coerceAtLeast(0L) / 1000L).toInt()
      if (leftSec <= 0) {
        finish()
        return
      }
      val m = leftSec / 60
      val s = leftSec % 60
      val formatted = String.format("%d:%02d", m, s)
      timerView.text = if (lang == "bn") toBanglaDigits(formatted) else formatted
      handler.postDelayed(this, 1000L)
    }
  }

  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)
    readExtras(intent)
    buildUi()
    applyThemeAndCopy()

    ViewCompat.setOnApplyWindowInsetsListener(rootView) { view, insets ->
      val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
      val pad = dp(28)
      view.setPadding(pad + bars.left, pad + bars.top, pad + bars.right, pad + bars.bottom)
      insets
    }

    onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
      override fun handleOnBackPressed() {
        returnToEBondhu()
      }
    })

    ContextCompat.registerReceiver(
      this,
      dismissReceiver,
      IntentFilter(FocusLockService.ACTION_DISMISS_OVERLAY),
      ContextCompat.RECEIVER_NOT_EXPORTED
    )
    dismissRegistered = true
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    setIntent(intent)
    readExtras(intent)
    applyThemeAndCopy()
  }

  override fun onResume() {
    super.onResume()
    handler.removeCallbacks(countdown)
    handler.post(countdown)
  }

  override fun onPause() {
    handler.removeCallbacks(countdown)
    super.onPause()
  }

  override fun onDestroy() {
    handler.removeCallbacks(countdown)
    if (dismissRegistered) {
      try { unregisterReceiver(dismissReceiver) } catch (_: Exception) { }
      dismissRegistered = false
    }
    super.onDestroy()
  }

  private fun readExtras(i: Intent?) {
    if (i == null) return
    endsAt = i.getLongExtra("endsAt", 0L)
    sessionLabel = i.getStringExtra("label").orEmpty()
    blockedPkg = i.getStringExtra("blockedPkg").orEmpty()
    lang = i.getStringExtra("lang") ?: "bn"
    isDark = i.getBooleanExtra("isDark", true)
    blockedCount = i.getIntExtra("blockedCount", 0)
  }

  private fun buildUi() {
    rootView = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER
    }

    eyebrowView = TextView(this).apply {
      textSize = 13f
      gravity = Gravity.CENTER
      letterSpacing = 0.02f
    }

    headingView = TextView(this).apply {
      textSize = 24f
      gravity = Gravity.CENTER
      setPadding(0, dp(12), 0, dp(6))
    }

    timerView = TextView(this).apply {
      text = "--:--"
      textSize = 52f
      fontFeatureSettings = "tnum"
      gravity = Gravity.CENTER
      setPadding(0, dp(14), 0, dp(10))
    }

    badgeView = TextView(this).apply {
      textSize = 12f
      gravity = Gravity.CENTER
      setPadding(dp(12), dp(6), dp(12), dp(6))
    }

    subView = TextView(this).apply {
      textSize = 15f
      gravity = Gravity.CENTER
      setLineSpacing(dp(4).toFloat(), 1f)
      setPadding(0, dp(22), 0, dp(34))
    }

    backBtn = Button(this).apply {
      isAllCaps = false
      textSize = 15f
      setPadding(dp(28), dp(14), dp(28), dp(14))
      setOnClickListener { returnToEBondhu() }
    }

    homeBtn = Button(this).apply {
      isAllCaps = false
      textSize = 14f
      setBackgroundColor(Color.TRANSPARENT)
      setPadding(dp(20), dp(12), dp(20), dp(12))
      setOnClickListener {
        val home = Intent(Intent.ACTION_MAIN).apply {
          addCategory(Intent.CATEGORY_HOME)
          flags = Intent.FLAG_ACTIVITY_NEW_TASK
        }
        startActivity(home)
        finish()
      }
    }

    val badgeParams = LinearLayout.LayoutParams(
      LinearLayout.LayoutParams.WRAP_CONTENT,
      LinearLayout.LayoutParams.WRAP_CONTENT
    ).apply {
      gravity = Gravity.CENTER_HORIZONTAL
      topMargin = dp(4)
    }

    val btnParams = LinearLayout.LayoutParams(
      LinearLayout.LayoutParams.MATCH_PARENT,
      LinearLayout.LayoutParams.WRAP_CONTENT
    ).apply {
      leftMargin = dp(12)
      rightMargin = dp(12)
    }

    val homeParams = LinearLayout.LayoutParams(
      LinearLayout.LayoutParams.WRAP_CONTENT,
      LinearLayout.LayoutParams.WRAP_CONTENT
    ).apply {
      topMargin = dp(8)
    }

    rootView.addView(eyebrowView)
    rootView.addView(headingView)
    rootView.addView(timerView)
    rootView.addView(badgeView, badgeParams)
    rootView.addView(subView)
    rootView.addView(backBtn, btnParams)
    rootView.addView(homeBtn, homeParams)
    setContentView(rootView)
  }

  private fun applyThemeAndCopy() {
    val bg = Color.parseColor(if (isDark) "#151514" else "#F7F6F3")
    val fg = Color.parseColor(if (isDark) "#ECEBE7" else "#1F1D1A")
    val fg2 = Color.parseColor(if (isDark) "#A8A59E" else "#57534C")
    val accent = Color.parseColor(if (isDark) "#6DBB95" else "#1F6B4F")
    val onAccent = Color.parseColor(if (isDark) "#0F1A14" else "#FFFFFF")
    val softBg = Color.parseColor(if (isDark) "#22332A" else "#E2EFE8")

    rootView.setBackgroundColor(bg)
    val ctrl = WindowInsetsControllerCompat(window, window.decorView)
    ctrl.isAppearanceLightStatusBars = !isDark
    ctrl.isAppearanceLightNavigationBars = !isDark

    eyebrowView.setTextColor(accent)
    headingView.setTextColor(fg)
    timerView.setTextColor(fg)
    subView.setTextColor(fg2)
    badgeView.setTextColor(accent)
    badgeView.background = GradientDrawable().apply {
      cornerRadius = dp(99).toFloat()
      setColor(softBg)
    }

    backBtn.setTextColor(onAccent)
    backBtn.background = GradientDrawable().apply {
      cornerRadius = dp(12).toFloat()
      setColor(accent)
    }
    homeBtn.setTextColor(fg2)

    val appLabel = resolveAppLabel(blockedPkg)
    val isBn = lang == "bn"
    eyebrowView.text = if (isBn) "eBondhu · ফোকাস লক" else "eBondhu · Focus Lock"
    headingView.text = if (sessionLabel.isNotBlank()) {
      sessionLabel
    } else if (isBn) {
      "ফোকাস সেশন চলছে"
    } else {
      "Focus session running"
    }

    if (blockedCount > 0) {
      badgeView.visibility = android.view.View.VISIBLE
      badgeView.text = if (isBn) {
        "আজ এই সেশনে ${toBanglaDigits(blockedCount.toString())} বার আটকানো হয়েছে"
      } else {
        "Blocked $blockedCount ${if (blockedCount == 1) "distraction" else "distractions"} this session"
      }
    } else {
      badgeView.visibility = android.view.View.GONE
    }

    subView.text = if (appLabel.isNotBlank()) {
      if (isBn) {
        "টাইমার শেষ না হওয়া পর্যন্ত $appLabel সাময়িকভাবে বন্ধ রাখা হয়েছে।"
      } else {
        "$appLabel is paused until your focus timer finishes."
      }
    } else {
      if (isBn) {
        "টাইমার শেষ না হওয়া পর্যন্ত এই অ্যাপটি সাময়িকভাবে বন্ধ রাখা হয়েছে।"
      } else {
        "This app is paused until your focus timer finishes."
      }
    }

    backBtn.text = if (isBn) "eBondhu-তে ফিরুন" else "Back to eBondhu"
    homeBtn.text = if (isBn) "হোম স্ক্রিনে যান" else "Go to Home"
  }

  private fun returnToEBondhu() {
    val main = Intent(this, MainActivity::class.java).apply {
      addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP)
      putExtra(NotificationHelper.EXTRA_ROUTE, "#/tools/focus")
    }
    startActivity(main)
    finish()
  }

  private fun resolveAppLabel(pkg: String): String {
    if (pkg.isBlank()) return ""
    return try {
      val info = packageManager.getApplicationInfo(pkg, 0)
      packageManager.getApplicationLabel(info).toString().trim()
    } catch (_: Exception) {
      pkg.substringAfterLast('.')
    }
  }

  private fun dp(v: Int): Int = (v * resources.displayMetrics.density).toInt()

  private fun toBanglaDigits(input: String): String {
    val digits = charArrayOf('০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯')
    val sb = StringBuilder(input.length)
    for (ch in input) {
      if (ch in '0'..'9') sb.append(digits[ch - '0']) else sb.append(ch)
    }
    return sb.toString()
  }
}
