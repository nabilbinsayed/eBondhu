# eBondhu

A free, private, modular progress tracker. Bangla first, English too.

Start bare-bones with flexible trackers, focus sessions, and a daily ledger,
then turn on only the built-in modules you actually use—tuition, salat,
workouts, study, goals, or journal. Everything lives on your own devices.
There is no account and no server.

## What it does

- **Today**: your pinned trackers, quick to-dos and checklists, optional 10-second check-in, and cards for whichever modules you enabled
- **Trackers**: daily, specific weekdays, every N days (fixed or rolling), X times/week, or X times/month—with targets and honest streaks
- **Focus & Lock**: focus timer with breathing, soundscapes, meditation, plus native Focus Lock on Android (YPT-style app blocking) and desktop (app watcher + companion browser extension)
- **Progress**: week, month, and year views with period comparisons and a year-long ledger
- **Built-in Modules (opt-in)**:
  - **Tuition**: students/batches, class cycles (e.g. 12 classes), 1-tap class log, fee due status and monthly earnings
  - **Salat**: 5 daily waqts (prayed / Jama'at / Qaza) with offline Bangladesh district prayer times
  - **Workout**: splits/routines, sets × reps × weight, inline rest timer, progressive overload and PRs
  - **Study**: courses, syllabus checklists, deadlines, marks and GPA
  - **Goals & Journal**: long-term targets and private daily entries
- **Help**: Kaan Pete Roi (09612-119911, 3 pm to 3 am daily) in Journal and Settings

## Your data

- Stored in the app's local database (IndexedDB) on each device
- **Sync between your own devices**, paired once with a QR code or pairing code
  - Directly device to device in the desktop and Android app, over the same Wi-Fi or the internet ([iroh](https://iroh.computer))
  - Through any WebDAV storage (Nextcloud and others) or a folder you choose
  - Or by carrying a sync file by hand
  - Everything that leaves a device is encrypted with a key only your devices have
- **Backups**: one-file backup with an optional passphrase, daily automatic backups in the desktop app
- **Export**: a zip of JSON, CSV and Markdown, readable without eBondhu

How it all fits together: [plans/100-local-first-rebuild.md](plans/100-local-first-rebuild.md)

## Run it

```bash
npm install
npm run dev          # web version at http://localhost:5173
npm test             # data, merge, encryption and date tests
```

Desktop app (needs Rust and the [Tauri prerequisites](https://tauri.app/start/prerequisites/)):

```bash
npm run tauri dev
npm run tauri build
```

Android: install the Android SDK and NDK, then `npm run apk` (builds an arm64
APK signed with your local debug key and installs it on a plugged-in phone).

## Releases

Pushing a version tag builds every app and attaches it to a GitHub release
(`.github/workflows/release.yml`):

```bash
git tag v0.2.0
git push origin v0.2.0
```

The tag has to match `version` in `src-tauri/tauri.conf.json`. Files get fixed
names (`eBondhu-windows-x64-setup.exe`, `eBondhu-macos.dmg`,
`eBondhu-linux-x86_64.AppImage`, `.deb`, `.rpm`, `eBondhu-android.apk`), and the
landing page links to `releases/latest/download/<name>`.

Desktop builds are not code-signed yet. The APK is signed with the release key
in the `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`,
`ANDROID_KEY_ALIAS` and `ANDROID_KEY_PASSWORD` repository secrets. Keep that
keystore safe: Android only installs updates signed with the same key.

## Website

`site/` is the landing page: plain HTML, CSS and JS with bundled fonts. No build step.
`npm run build:web` puts it together with the web app into `dist-web/`:

```
dist-web/       landing page (site/)
dist-web/app/   the web app, built with base /app/
```

That folder works on any static host. It is live at https://ebondhu.pages.dev
(Cloudflare Pages). Every push to `main` runs `.github/workflows/deploy.yml`,
which builds `dist-web/` and deploys it. The workflow needs two repository
secrets: `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` (an API token with
the Account › Cloudflare Pages › Edit permission).

## Project layout

```
src/lib/          data layer, sync, backup, encryption, stats, translations
src/pages/        Today, Trackers, Study, Goals, Journal, Progress, Settings
src/tools/        focus timer, breathing, sounds, meditation
src/components/   shared UI and charts
src-tauri/        native shell: p2p sync, files, WebDAV without CORS
site/             landing page
```

## License

eBondhu is free software under the [GNU General Public License v3.0 or later](LICENSE).
You may use, study, change and share it. If you distribute a version you
changed, it has to stay under the same license, with its source available.
