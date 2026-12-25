# Keep @JavascriptInterface annotations and methods for WebView bridge
-keepattributes *Annotation*

-keepclassmembers class app.ebondhu.FocusLockBridge {
    @android.webkit.JavascriptInterface <methods>;
}

-keep class app.ebondhu.FocusLockBridge { *; }
-keep class app.ebondhu.FocusLockService { *; }
-keep class app.ebondhu.AmbientSoundService { *; }
-keep class app.ebondhu.FocusOverlayActivity { *; }
-keep class app.ebondhu.ReminderReceiver { *; }
-keep class app.ebondhu.BootReceiver { *; }
-keep class app.ebondhu.NotificationHelper { *; }
