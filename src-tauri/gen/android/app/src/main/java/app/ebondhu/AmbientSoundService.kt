package app.ebondhu

import android.app.Notification
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioTrack
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.Process
import org.json.JSONObject
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sin
import kotlin.math.tanh
import kotlin.random.Random

class AmbientSoundService : Service() {

  companion object {
    const val ACTION_START = "app.ebondhu.SOUND_START"
    const val ACTION_UPDATE = "app.ebondhu.SOUND_UPDATE"
    const val ACTION_STOP = "app.ebondhu.SOUND_STOP"
    const val ACTION_SOUND_STOPPED = "app.ebondhu.SOUND_STOPPED"
    const val EXTRA_CONFIG = "config"

    private const val SAMPLE_RATE = 22050
    private const val FRAME_COUNT = 1024
    private const val FADE_MS = 4000L

    @Volatile
    private var running: Boolean = false

    @Volatile
    private var activeSleepEndsAt: Long = 0L

    fun getStateJson(): String = JSONObject()
      .put("playing", running)
      .put("sleepEndsAt", if (running && activeSleepEndsAt > System.currentTimeMillis()) activeSleepEndsAt else 0L)
      .toString()
  }

  private val mainHandler = Handler(Looper.getMainLooper())
  private var audioThread: Thread? = null
  @Volatile
  private var threadActive: Boolean = false

  // Target volumes (updated from WebView thread, read & ramped on audio thread)
  @Volatile private var targetMaster: Double = 0.85
  @Volatile private var targetRain: Double = 0.7
  @Volatile private var targetOcean: Double = 0.0
  @Volatile private var targetWind: Double = 0.3
  @Volatile private var targetDrone: Double = 0.4
  @Volatile private var targetBinaural: Double = 0.5
  @Volatile private var targetBaseFreq: Double = 210.0
  @Volatile private var targetBeatFreq: Double = 10.0
  @Volatile private var focusDuckFactor: Double = 1.0

  @Volatile private var lang: String = "bn"
  @Volatile private var presetTitle: String = ""
  @Volatile private var sleepEndsAt: Long = 0L

  private var audioManager: AudioManager? = null
  private var audioFocusRequest: AudioFocusRequest? = null
  private var hasAudioFocus: Boolean = false

  private val legacyFocusListener = AudioManager.OnAudioFocusChangeListener { change ->
    onAudioFocusChanged(change)
  }

  private fun onAudioFocusChanged(change: Int) {
    when (change) {
      AudioManager.AUDIOFOCUS_LOSS -> {
        mainHandler.post { stopPlaybackAndService(broadcast = true) }
      }
      AudioManager.AUDIOFOCUS_LOSS_TRANSIENT -> {
        focusDuckFactor = 0.0
      }
      AudioManager.AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK -> {
        focusDuckFactor = 0.25
      }
      AudioManager.AUDIOFOCUS_GAIN -> {
        focusDuckFactor = 1.0
      }
    }
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onCreate() {
    super.onCreate()
    NotificationHelper.ensureChannels(this)
    audioManager = getSystemService(Context.AUDIO_SERVICE) as? AudioManager
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    when (intent?.action) {
      ACTION_STOP -> {
        stopPlaybackAndService(broadcast = true)
        return START_NOT_STICKY
      }
      ACTION_UPDATE -> {
        intent.getStringExtra(EXTRA_CONFIG)?.let { applyConfig(it) }
        if (running) {
          activeSleepEndsAt = sleepEndsAt
          updateNotification()
          if (!threadActive) startAudioLoop()
        } else {
          stopPlaybackAndService(broadcast = true)
        }
        return START_NOT_STICKY
      }
      else -> {
        intent?.getStringExtra(EXTRA_CONFIG)?.let { applyConfig(it) }
        activeSleepEndsAt = sleepEndsAt
        if (!requestFocus()) {
          running = false
          activeSleepEndsAt = 0L
          sendStoppedBroadcast()
          stopSelf()
          return START_NOT_STICKY
        }
        val notif = buildNotification()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
          startForeground(NotificationHelper.SOUND_NOTIF_ID, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK)
        } else {
          startForeground(NotificationHelper.SOUND_NOTIF_ID, notif)
        }
        running = true
        focusDuckFactor = 1.0
        startAudioLoop()
        return START_NOT_STICKY
      }
    }
  }

  override fun onDestroy() {
    stopAudioLoop()
    abandonFocus()
    running = false
    activeSleepEndsAt = 0L
    super.onDestroy()
  }

  private fun applyConfig(raw: String) {
    try {
      val obj = JSONObject(raw)
      if (obj.has("lang")) lang = obj.optString("lang", lang)
      if (obj.has("title")) presetTitle = obj.optString("title", "")
      if (obj.has("sleepEndsAt")) sleepEndsAt = obj.optLong("sleepEndsAt", 0L)
      if (obj.has("baseFreq")) targetBaseFreq = obj.optDouble("baseFreq", targetBaseFreq).coerceIn(60.0, 600.0)
      if (obj.has("beatFreq")) targetBeatFreq = obj.optDouble("beatFreq", targetBeatFreq).coerceIn(1.0, 40.0)
      obj.optJSONObject("volumes")?.let { v ->
        if (v.has("master")) targetMaster = v.optDouble("master", targetMaster).coerceIn(0.0, 1.0)
        if (v.has("rain")) targetRain = v.optDouble("rain", targetRain).coerceIn(0.0, 1.0)
        if (v.has("ocean")) targetOcean = v.optDouble("ocean", targetOcean).coerceIn(0.0, 1.0)
        if (v.has("wind")) targetWind = v.optDouble("wind", targetWind).coerceIn(0.0, 1.0)
        if (v.has("drone")) targetDrone = v.optDouble("drone", targetDrone).coerceIn(0.0, 1.0)
        if (v.has("binaural")) targetBinaural = v.optDouble("binaural", targetBinaural).coerceIn(0.0, 1.0)
      }
    } catch (_: Exception) {
      // Ignore malformed config payload
    }
  }

  private fun requestFocus(): Boolean {
    val am = audioManager ?: return true
    if (hasAudioFocus) return true
    val res = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val attrs = AudioAttributes.Builder()
        .setUsage(AudioAttributes.USAGE_MEDIA)
        .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
        .build()
      val req = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
        .setAudioAttributes(attrs)
        .setAcceptsDelayedFocusGain(false)
        .setWillPauseWhenDucked(false)
        .setOnAudioFocusChangeListener(legacyFocusListener, mainHandler)
        .build()
      audioFocusRequest = req
      am.requestAudioFocus(req)
    } else {
      @Suppress("DEPRECATION")
      am.requestAudioFocus(legacyFocusListener, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN)
    }
    hasAudioFocus = res == AudioManager.AUDIOFOCUS_REQUEST_GRANTED
    return hasAudioFocus
  }

  private fun abandonFocus() {
    val am = audioManager ?: return
    if (!hasAudioFocus) return
    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        audioFocusRequest?.let { am.abandonAudioFocusRequest(it) }
        audioFocusRequest = null
      } else {
        @Suppress("DEPRECATION")
        am.abandonAudioFocus(legacyFocusListener)
      }
    } catch (_: Exception) { }
    hasAudioFocus = false
  }

  private fun startAudioLoop() {
    if (threadActive) return
    threadActive = true
    audioThread = Thread({
      Process.setThreadPriority(Process.THREAD_PRIORITY_AUDIO)
      val minBuf = AudioTrack.getMinBufferSize(
        SAMPLE_RATE,
        AudioFormat.CHANNEL_OUT_STEREO,
        AudioFormat.ENCODING_PCM_16BIT
      )
      val bufBytes = max(minBuf, FRAME_COUNT * 2 * 2)
      val attrs = AudioAttributes.Builder()
        .setUsage(AudioAttributes.USAGE_MEDIA)
        .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
        .build()
      val fmt = AudioFormat.Builder()
        .setSampleRate(SAMPLE_RATE)
        .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
        .setChannelMask(AudioFormat.CHANNEL_OUT_STEREO)
        .build()

      var track: AudioTrack? = null
      try {
        track = AudioTrack.Builder()
          .setAudioAttributes(attrs)
          .setAudioFormat(fmt)
          .setBufferSizeInBytes(bufBytes)
          .setTransferMode(AudioTrack.MODE_STREAM)
          .build()
        track.play()

        val pcm = ShortArray(FRAME_COUNT * 2)
        val rng = Random(System.nanoTime())
        val twoPiOverSr = 2.0 * PI / SAMPLE_RATE

        // Smoothed gains to avoid clicks on slider changes
        var curMaster = targetMaster
        var curRain = targetRain
        var curOcean = targetOcean
        var curWind = targetWind
        var curDrone = targetDrone
        var curBinaural = targetBinaural
        var curDuck = focusDuckFactor

        // Pink noise state (rain)
        var b0 = 0.0; var b1 = 0.0; var b2 = 0.0; var b3 = 0.0; var b4 = 0.0; var b5 = 0.0; var b6 = 0.0
        var rainLp = 0.0

        // Brown noise state (ocean)
        var brown = 0.0
        var oceanLp = 0.0
        var oceanLfoPhase = 0.0

        // Bandpass state (wind) — simple 2-pole SVF
        var windLfoPhase = 0.0
        var windLow = 0.0
        var windBand = 0.0

        // Drone chord oscillators (C3, G3, C4 triangle) + LP
        var droneP1 = 0.0; var droneP2 = 0.0; var droneP3 = 0.0
        var droneLp = 0.0

        // Binaural L/R sine oscillators
        var binPhaseL = 0.0
        var binPhaseR = 0.0

        var sleepExpired = false

        while (threadActive) {
          val now = System.currentTimeMillis()
          val end = sleepEndsAt
          var sleepGain = 1.0
          if (end > 0L) {
            val left = end - now
            if (left <= 0L) {
              sleepExpired = true
              break
            } else if (left < FADE_MS) {
              sleepGain = (left.toDouble() / FADE_MS.toDouble()).coerceIn(0.0, 1.0)
            }
          }

          val tMaster = targetMaster
          val tRain = targetRain
          val tOcean = targetOcean
          val tWind = targetWind
          val tDrone = targetDrone
          val tBin = targetBinaural
          val tDuck = focusDuckFactor
          val baseF = targetBaseFreq
          val beatF = targetBeatFreq

          val rainAlpha = 1.0 - kotlin.math.exp(-twoPiOverSr * 1400.0)
          val droneAlpha = 1.0 - kotlin.math.exp(-twoPiOverSr * 450.0)
          val smooth = 0.004

          for (i in 0 until FRAME_COUNT) {
            curMaster += (tMaster - curMaster) * smooth
            curRain += (tRain - curRain) * smooth
            curOcean += (tOcean - curOcean) * smooth
            curWind += (tWind - curWind) * smooth
            curDrone += (tDrone - curDrone) * smooth
            curBinaural += (tBin - curBinaural) * smooth
            curDuck += (tDuck - curDuck) * 0.01

            val white = rng.nextDouble() * 2.0 - 1.0

            // Pink noise -> rain LP
            b0 = 0.99886 * b0 + white * 0.0555179
            b1 = 0.99332 * b1 + white * 0.0750759
            b2 = 0.96900 * b2 + white * 0.1538520
            b3 = 0.86650 * b3 + white * 0.3104856
            b4 = 0.55000 * b4 + white * 0.5329522
            b5 = -0.7616 * b5 - white * 0.0168980
            val pink = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.16
            b6 = white * 0.115926
            rainLp += rainAlpha * (pink - rainLp)
            val sRain = rainLp * curRain * 0.9

            // Brown noise -> ocean slow-swelling LP
            brown = (brown + 0.04 * white) / 1.02
            oceanLfoPhase += twoPiOverSr * 0.1
            if (oceanLfoPhase > 2.0 * PI) oceanLfoPhase -= 2.0 * PI
            val oceanCutoff = 450.0 + 240.0 * sin(oceanLfoPhase)
            val oceanAlpha = (1.0 - kotlin.math.exp(-twoPiOverSr * oceanCutoff)).coerceIn(0.01, 0.95)
            oceanLp += oceanAlpha * ((brown * 2.2) - oceanLp)
            val sOcean = oceanLp * curOcean * 0.8

            // White noise -> wind bandpass SVF modulated at 0.18 Hz
            windLfoPhase += twoPiOverSr * 0.18
            if (windLfoPhase > 2.0 * PI) windLfoPhase -= 2.0 * PI
            val windFreq = 650.0 + 300.0 * sin(windLfoPhase)
            val f = (2.0 * sin(PI * windFreq / SAMPLE_RATE)).coerceIn(0.01, 0.8)
            val q = 0.5 // damping (Q=2)
            windLow += f * windBand
            val high = white * 0.35 - windLow - q * windBand
            windBand += f * high
            val sWind = windBand * curWind * 0.45

            // Warm triangle drone chord (C3, G3, C4) -> LP
            droneP1 += 130.81 / SAMPLE_RATE; if (droneP1 >= 1.0) droneP1 -= 1.0
            droneP2 += 196.00 / SAMPLE_RATE; if (droneP2 >= 1.0) droneP2 -= 1.0
            droneP3 += 261.63 / SAMPLE_RATE; if (droneP3 >= 1.0) droneP3 -= 1.0
            val tri = (triWave(droneP1) + triWave(droneP2) + triWave(droneP3)) * 0.18
            droneLp += droneAlpha * (tri - droneLp)
            val sDrone = droneLp * curDrone * 0.55

            // Binaural sine L/R
            binPhaseL += twoPiOverSr * baseF
            binPhaseR += twoPiOverSr * (baseF + beatF)
            if (binPhaseL > 2.0 * PI) binPhaseL -= 2.0 * PI
            if (binPhaseR > 2.0 * PI) binPhaseR -= 2.0 * PI
            val binGain = curBinaural * 0.22
            val binL = sin(binPhaseL) * binGain
            val binR = sin(binPhaseR) * binGain

            val common = sRain + sOcean + sWind + sDrone
            val gain = curMaster * sleepGain * curDuck
            val outL = tanh((common + binL) * gain * 1.15)
            val outR = tanh((common + binR) * gain * 1.15)

            val idx = i * 2
            pcm[idx] = (outL * 30000.0).toInt().coerceIn(-32767, 32767).toShort()
            pcm[idx + 1] = (outR * 30000.0).toInt().coerceIn(-32767, 32767).toShort()
          }

          if (threadActive) {
            track.write(pcm, 0, pcm.size)
          }
        }

        if (sleepExpired) {
          mainHandler.post { stopPlaybackAndService(broadcast = true) }
        }
      } catch (_: Exception) {
        mainHandler.post { stopPlaybackAndService(broadcast = true) }
      } finally {
        threadActive = false
        try { track?.pause() } catch (_: Exception) { }
        try { track?.flush() } catch (_: Exception) { }
        try { track?.stop() } catch (_: Exception) { }
        try { track?.release() } catch (_: Exception) { }
      }
    }, "eBondhu-AmbientAudio").apply {
      isDaemon = true
      start()
    }
  }

  private fun triWave(phase: Double): Double {
    return if (phase < 0.5) 4.0 * phase - 1.0 else 3.0 - 4.0 * phase
  }

  private fun stopAudioLoop() {
    threadActive = false
    val t = audioThread
    audioThread = null
    if (t != null && t != Thread.currentThread()) {
      try { t.join(400L) } catch (_: Exception) { }
    }
  }

  private fun stopPlaybackAndService(broadcast: Boolean) {
    stopAudioLoop()
    abandonFocus()
    running = false
    sleepEndsAt = 0L
    activeSleepEndsAt = 0L
    if (broadcast) sendStoppedBroadcast()
    stopForeground(STOP_FOREGROUND_REMOVE)
    stopSelf()
  }

  private fun sendStoppedBroadcast() {
    sendBroadcast(Intent(ACTION_SOUND_STOPPED).setPackage(packageName))
  }

  private fun updateNotification() {
    val nm = getSystemService(NotificationManager::class.java) ?: return
    nm.notify(NotificationHelper.SOUND_NOTIF_ID, buildNotification())
  }

  private fun buildNotification(): Notification {
    val openIntent = Intent(this, MainActivity::class.java).apply {
      addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP)
      putExtra(NotificationHelper.EXTRA_ROUTE, "#/tools/sounds")
    }
    val openPi = PendingIntent.getActivity(
      this,
      NotificationHelper.SOUND_NOTIF_ID,
      openIntent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )

    val stopIntent = Intent(this, AmbientSoundService::class.java).apply {
      action = ACTION_STOP
    }
    val stopPi = PendingIntent.getService(
      this,
      NotificationHelper.SOUND_NOTIF_ID + 1,
      stopIntent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )

    val isBn = lang == "bn"
    val title = if (presetTitle.isNotBlank()) {
      "eBondhu · $presetTitle"
    } else if (isBn) {
      "eBondhu · শব্দ চলছে"
    } else {
      "eBondhu · Sounds playing"
    }
    val hasSleep = sleepEndsAt > System.currentTimeMillis()
    val body = when {
      hasSleep -> if (isBn) "স্লিপ টাইমার চালু আছে" else "Sleep timer active"
      isBn -> "ব্যাকগ্রাউন্ডে বাজছে"
      else -> "Playing in background"
    }

    val builder = NotificationCompatBuilder(this)
      .setSmallIcon(R.mipmap.ic_launcher)
      .setContentTitle(title)
      .setContentText(body)
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setContentIntent(openPi)
      .addAction(0, if (isBn) "বন্ধ করুন" else "Stop", stopPi)

    if (hasSleep) {
      builder.setUsesChronometer(true).setChronometerCountDown(true).setWhen(sleepEndsAt).setShowWhen(true)
    } else {
      builder.setShowWhen(false)
    }

    return builder.build()
  }

  private fun NotificationCompatBuilder(ctx: Context) =
    androidx.core.app.NotificationCompat.Builder(ctx, NotificationHelper.CHANNEL_SOUNDS)
}
