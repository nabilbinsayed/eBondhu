package app.ebondhu

import android.content.Intent
import android.graphics.Color
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity

class FocusOverlayActivity : AppCompatActivity() {

  private val handler = Handler(Looper.getMainLooper())
  private var endsAt: Long = 0L
  private lateinit var timerView: TextView

  private val countdown = object : Runnable {
    override fun run() {
      val leftSec = ((endsAt - System.currentTimeMillis()).coerceAtLeast(0L) / 1000L).toInt()
      if (leftSec <= 0) {
        finish()
        return
      }
      val m = leftSec / 60
      val s = leftSec % 60
      timerView.text = String.format("%d:%02d", m, s)
      handler.postDelayed(this, 1000L)
    }
  }

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    endsAt = intent.getLongExtra("endsAt", 0L)
    val label = intent.getStringExtra("label").orEmpty()

    val root = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER
      setBackgroundColor(Color.parseColor("#151514"))
      setPadding(64, 64, 64, 64)
    }

    val eyebrow = TextView(this).apply {
      text = "eBondhu · Focus Lock"
      setTextColor(Color.parseColor("#6DBB95"))
      textSize = 14f
      gravity = Gravity.CENTER
    }

    val heading = TextView(this).apply {
      text = if (label.isNotBlank()) label else "Focus session running"
      setTextColor(Color.parseColor("#ECEBE7"))
      textSize = 22f
      gravity = Gravity.CENTER
      setPadding(0, 20, 0, 12)
    }

    timerView = TextView(this).apply {
      text = "--:--"
      setTextColor(Color.parseColor("#ECEBE7"))
      textSize = 44f
      gravity = Gravity.CENTER
      setPadding(0, 16, 0, 24)
    }

    val sub = TextView(this).apply {
      text = "This app is paused until your focus timer finishes."
      setTextColor(Color.parseColor("#A8A59E"))
      textSize = 15f
      gravity = Gravity.CENTER
      setPadding(0, 0, 0, 48)
    }

    val backBtn = Button(this).apply {
      text = "Back to eBondhu"
      setBackgroundColor(Color.parseColor("#1F6B4F"))
      setTextColor(Color.WHITE)
      setPadding(48, 24, 48, 24)
      setOnClickListener {
        val main = Intent(this@FocusOverlayActivity, MainActivity::class.java).apply {
          addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        }
        startActivity(main)
        finish()
      }
    }

    root.addView(eyebrow)
    root.addView(heading)
    root.addView(timerView)
    root.addView(sub)
    root.addView(backBtn)
    setContentView(root)
  }

  override fun onResume() {
    super.onResume()
    handler.post(countdown)
  }

  override fun onPause() {
    handler.removeCallbacks(countdown)
    super.onPause()
  }
}
