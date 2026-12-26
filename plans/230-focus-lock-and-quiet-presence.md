# Wave 3 & 4: Focus Lock (YPT + Cold Turkey Lite) & Quiet Presence

Depends on: Wave 1 (core & focus timer cleanup)
Goal: Give eBondhu real, local-first distraction blocking tied directly to its Focus timer (YPT-style app blocking on Android and zero-root app + website blocking on Desktop) and refine the app so it genuinely stays out of your way in the background.

---

## Wave 3A: Shared Focus Lock Model (`src/lib/focusLock.js` + `src/lib/focus.jsx`)

### Lock Rules (Device-Local, Stored in `localStorage` / Dexie `meta`)
App package names and desktop binaries differ per device, so Focus Lock rules are **device-local** (not synced as broken paths between Android and Linux):
```js
{
  enabled: false,
  mode: 'blocklist',       // 'blocklist' (block picked apps) | 'allowlist' (YPT-style: allow ONLY picked apps)
  strict: false,           // if true: no pause/cancel during focus without friction
  strictUnlock: 'phrase',  // 'none' | 'cooldown_30s' | 'phrase' (type 40-char calm sentence)
  // Android: package names (e.g. 'com.instagram.android', 'com.google.android.youtube')
  androidPackages: [],
  androidAllowed: ['com.android.dialer', 'com.android.calculator2'],
  // Desktop: process names (e.g. 'discord', 'steam', 'vlc')
  desktopApps: [],
  // Desktop browser extension: blocked domains
  blockedDomains: ['youtube.com', 'facebook.com', 'instagram.com', 'tiktok.com', 'reddit.com', 'x.com'],
}
```

### Lifecycle Hook in `src/lib/focus.jsx`
- When `focus.start()` begins a `'focus'` phase and `focusLock.enabled === true`:
  - Call platform bridge `focusLock.engage({ endsAt, rules })`.
- When phase switches to `'break'` or session finishes/resets:
  - Call `focusLock.release()`.
- When `strict === true` and phase is `'focus'`:
  - `pause`, `reset`, and `finishEarly` open a **Strict Unlock** confirmation sheet (either a 30-second silent wait or typing a short phrase: enough friction to stop impulse-quitting without locking someone out in an emergency).
- On **Web**: clearly display *"App & site blocking works in the Android and Desktop apps"*, with no fake promises.

---

## Wave 3B: Android Focus Lock, YPT Style (Kotlin Tauri Plugin)

Because eBondhu ships a direct APK (`eBondhu-android.apk`), we have full access to native Android focus-guard APIs inside `src-tauri/gen/android` (or a dedicated workspace crate `src-tauri/plugins/focus-lock`).

### Architecture
1. **Installed Apps Picker (`list_installed_apps`)**:
   - Uses `PackageManager.getInstalledApplications()` filtered to launchable apps (`ACTION_MAIN` + `CATEGORY_LAUNCHER`), returning `{ packageName, label, isSystem }` (plus cached icon data URL if needed).
   - Quick presets in UI: *"Social media"* (Facebook, Instagram, TikTok, Snapchat, X, Reddit), *"Video & Games"* (YouTube, Netflix, etc.), plus *"Essential allowlist"* (Phone, Messages, Calculator, Clock, Dictionary, PDF reader, eBondhu).
2. **Foreground Watchdog Service (`FocusLockService.kt`)**:
   - Runs as an Android `ForegroundService` (`FOREGROUND_SERVICE_SPECIAL_USE` / persistent notification showing live countdown: *"Focus Lock active · 22 min left"*) so Android never kills it mid-session.
   - **Detection engine (dual-mode, user chooses):**
     - **Standard mode (`UsageStatsManager`):** polls `queryEvents` every 500ms while screen is interactive (zero battery drain when screen is off via `SCREEN_ON`/`SCREEN_OFF` receiver). Works cleanly without Accessibility permission.
     - **Instant mode (optional `AccessibilityService`):** listens to `TYPE_WINDOW_STATE_CHANGED` for zero-delay blocking of distracting apps.
3. **Lock Overlay (`FocusOverlayActivity` / `SYSTEM_ALERT_WINDOW`)**:
   - Whenever a blocked package (or non-allowed package in `allowlist` mode) enters the foreground:
     - Immediately brings up a full-screen calm eBondhu overlay (or launches `FocusOverlayActivity` with `FLAG_ACTIVITY_NEW_TASK | FLAG_ACTIVITY_SINGLE_TOP`) showing Bondhu, remaining focus time, the current task label, and a **"Back to focus"** button (which sends the user to Home or eBondhu).
   - **Emergency safety:** Phone dialer, emergency calls, incoming calls, and system settings (when unlocked via Strict Unlock) are *never* blocked.
4. **Permissions Wizard in UI (`src/components/FocusLockSheet.jsx`)**:
   - Checks permission status via Tauri commands (`check_lock_permissions`) and opens the exact Android Settings intents:
     1. Usage Access (`ACTION_USAGE_ACCESS_SETTINGS`)
     2. Display over other apps (`ACTION_MANAGE_OVERLAY_PERMISSION`)
     3. Notifications (`POST_NOTIFICATIONS` on Android 13+)
     4. Optional: Accessibility Service (for instant lock)
   - Plain-language privacy note: *"eBondhu only checks the active app name locally during focus sessions. Nothing is logged or sent anywhere."*

---

## Wave 3C: Desktop Focus Lock, Cold Turkey Lite (Rust + Companion WebExtension)

Zero-root, works identically across **Linux, Windows, and macOS** without requiring `sudo`/Admin elevation or touching `/etc/hosts`.

### 1. Rust Process Watcher (`src-tauri/src/focus_lock.rs`)
- Add `sysinfo` crate (lightweight process listing only) to `src-tauri/Cargo.toml`.
- Tauri commands:
  - `focus_lock_start(config)`: stores active lock state (`ends_at`, `blocked_apps`, `blocked_domains`) and spawns an async Tokio task polling running processes every 2 seconds.
  - `focus_lock_stop()`: clears active state and stops watcher.
  - `focus_lock_list_apps()`: returns currently running user process names for easy picking in UI.
- When a blocked desktop app is detected during an active focus session:
  - In **Gentle mode**: brings eBondhu / sends a desktop notification warning.
  - In **Block mode**: terminates the matched process cleanly (`SIGTERM` on Unix / `TerminateProcess` on Windows) and notifies the user (*"Closed Discord · Focus Lock active, 18 min left"*).
  - Hardcoded safety denylist prevents users from accidentally blocking critical system processes (`systemd`, `explorer.exe`, `WindowServer`, `ebondhu`, etc.).

### 2. Companion Website Blocker (`extensions/focus-guard/`)
- Instead of editing `/etc/hosts` (needs root, breaks DNS cache, can't be toggled cleanly per session), run a tiny loopback-only HTTP server inside `src-tauri` bound strictly to `127.0.0.1` (fixed local port e.g. `47831` with a generated per-install bearer token or CORS-restricted `GET /status` returning `{ active, endsAt, blockedDomains, label }`).
- Ship a minimal, auditable Manifest V3 WebExtension (`extensions/focus-guard/`) for **Chrome / Brave / Edge / Firefox**:
  - Polls `http://127.0.0.1:47831/status` every 5 seconds (or SSE stream for instant updates!).
  - Uses `declarativeNetRequest` (or tab redirect) to redirect blocked domains to a calm built-in `blocked.html` page showing *"Focus session running · 18 min left"* with zero network calls outside localhost.
  - When eBondhu desktop isn't running or focus isn't active, the extension does nothing and uses zero CPU.

---

## Wave 4: Quiet Background Presence ("Stays Out of Your Way")

Lean into the desktop tray + Mini window already started in `src-tauri/src/lib.rs` and `src/pages/Mini.jsx`:

1. **Desktop Tray & Autostart (`src-tauri/src/lib.rs`)**:
   - Add `tauri-plugin-autostart` with an opt-in *"Start minimized in tray"* toggle in Settings.
   - Update tray tooltip dynamically while a Focus session is running (`eBondhu · 18:42 Focus`) + add a *"Start / Pause focus"* tray menu item.
   - Global shortcut (`Alt+Shift+E` configurable) to toggle the Mini window without breaking flow.
2. **Upgraded Mini Window (`src/pages/Mini.jsx`)**:
   - Add a compact **Today quick-tick** tab alongside To-dos, Checklists, and Timer:
     - Tick pinned trackers, tap a Salat waqt, or log a Tuition class in 2 seconds from the floating mini window without opening the full dashboard.
3. **Android Quick Presence**:
   - Persistent Focus notification already provides Pause / Finish actions.
   - Add a lightweight daily check-in / prayer reminder notification action (using Android notification channels) so users can interact without doom-scrolling into the full app.

---

## Verification Checklist for Waves 3 & 4
- [ ] Pure JS unit tests (`src/lib/focusLock.test.js`): domain matching (subdomains, `www.`, invalid inputs), allowlist vs blocklist logic, strict unlock validation.
- [ ] Rust unit tests (`cargo test` in `src-tauri`): safety denylist prevents killing system processes, loopback server binds only `127.0.0.1`, returns exact JSON schema when active/inactive.
- [ ] Android APK build (`npm run apk` / Gradle) compiles cleanly with new Kotlin Focus Lock service & manifest permissions.
- [ ] Browser extension (`extensions/focus-guard/`) validates cleanly as MV3 in Chromium & Firefox and redirects blocked domains only while Focus Lock is active.
- [ ] Manual end-to-end smoke check on Linux desktop (tray + Mini window + process lock + browser extension) and on a real Android phone (UsageStats + overlay + allowlist/blocklist).
