# eBondhu, rebuilt: local-first progress companion

Status: first version built (branch `claude/ebondhu-product-salvage-f6e036`)

## What it is

A free, open, Bangla-first app for students and young adults to track academic
and lifestyle progress. Everything lives on the user's devices. No account, no
server, no paywall.

## Goals

1. Thorough progress tracking: custom trackers, study, goals, reviews
2. No lock-in: open export formats, open sync options, open source
3. Seamless sync between desktop and phone, pair once
4. Proper backups
5. A small, useful set of tools

## Kept, changed, removed

| Area | Decision |
| --- | --- |
| Express server, SQLite, auth, Google OAuth, Render | Removed |
| PHQ-9 / GAD-7 / PSS, wellness score, question engine, EMA, profiling | Removed |
| Mascot, companion dialogue, startup quotes, telemetry | Removed |
| Landing page, login, 9-step onboarding | Replaced by a 2-step first run |
| Soundscape synth (`audioSynth.js`), meditation scripts | Kept |
| Focus timer, breathing, meditation, journal | Rebuilt on the new data layer |
| Kaan Pete Roi helpline | Kept, in Settings and Journal |

## Features

- **Today**: 10-second check-in (mood, energy, sleep hours), pinned trackers,
  habits due today, upcoming deadlines
- **Trackers**: user-defined, of kind `check`, `number`, `rating` (1-5),
  `duration` (minutes) or `count`, with optional daily target and unit
- **Study**: courses, deadlines, marks, results
  - Optional degree template (bundled: CUET B.Sc. Engg CSE; or load any
    program file, format in `src/lib/program.js`) fills in courses, credits,
    theory/sessional and syllabus topics term by term, with elective picking
  - Syllabus checklist per course (not started / studied / revised)
  - Bangladesh 4.00 letter scale or plain grade points; term GPA, CGPA,
    credits earned, and a target-CGPA planner
- **Goals**: target value by a date, fed manually, by a tracker, or by focus
  minutes on a subject
- **Journal**: entries with mood and three good things, Markdown export
- **Progress**: 12-week ledger heatmap, trend lines, week/month vs previous
- **Tools**: focus timer, breathing, soundscapes, meditation
- **Settings**: language (বাংলা / English), theme, devices and sync, backup,
  help line

## Data model

IndexedDB (via Dexie), one table per collection. Every record:

```
{ id: uuid, createdAt, updatedAt, deleted: 0|1, deviceId, ...fields }
```

Deletes are tombstones so they sync. Collections: `trackers`, `entries`
(tracker values per day), `checkins`, `subjects`, `sessions`, `tasks`
(assignments/exams), `grades`, `goals`, `journal`, `settings`.

Dates are stored as local `YYYY-MM-DD` strings, never sliced from UTC.

## Sync

- **Merge**: last-writer-wins per record by `updatedAt`, ties broken by
  `deviceId`. Tracking data is mostly append-only, so conflicts are rare.
- **Bundle**: a full snapshot of all collections, JSON, gzip, then AES-GCM with
  the group key. Same format for every transport.
- **Pairing**: a device shows a QR code / pair code with its node address and
  the 256-bit group key. The new device scans it once. After that devices know
  each other and sync on their own. No passwords.
- **Transports**
  1. Peer to peer via [iroh](https://iroh.computer) (desktop and Android app):
     LAN direct, internet with hole punching, encrypted relay fallback.
     Inbound bundles that fail to decrypt are dropped; senders that decrypt
     are added as known devices.
  2. WebDAV (Nextcloud or any provider): encrypted bundle file per device.
  3. Folder: write/read the same encrypted files from any folder.
  4. Manual: download / import a sync file.
- **Later**: Google Drive app folder, key rotation when a device is removed.

## Backup and export

- Full backup: plain JSON (optionally passphrase-encrypted), restore anywhere
- Open export: JSON + CSV per collection + Markdown journal (zip)
- Auto backup on desktop to a chosen folder, keeps the last 10

## Platforms

Tauri 2: Linux, Windows, macOS, Android from one codebase. The same build runs
as a web app (no p2p sync there; WebDAV/folder/manual work).
iOS later (needs a Mac and a paid developer account).

## Design direction

- Product: a ledger for a student's days, study and habits
- Character: calm, steady, quietly warm
- World: an exercise book (khata) on a study desk, ruled paper, ink, a red margin line
- Moments: the ledger heatmap on Today and Progress, the focus timer dial
- Signature: the red margin rule beside page titles, like a khata margin
- Type: Instrument Sans + Hind Siliguri (UI), Newsreader + Noto Serif Bengali
  (page titles); fonts bundled for offline
- Accent: ink green; neutrals warm grey; light and dark

## Known gaps (next steps)

- **QR scanning**: devices show a QR code, but the app can't scan one yet.
  Pairing works by copying the code. Add `tauri-plugin-barcode-scanner` on Android.
- **Android folders**: backup and restore go through the system file picker
  (`content://` URIs, opened with `tauri-plugin-fs`). The dialog plugin has no
  folder picker on Android, so the sync folder and automatic backups are
  desktop only (`hasFolders` in `src/lib/platform.js`).
- **Code signing**: desktop builds are unsigned (macOS ad-hoc). Add an Apple
  Developer ID and a Windows certificate to drop the first-launch warnings.
- **Key rotation**: forgetting a device stops syncing with it, but it still
  knows the group key. Rotate the key when a device is removed.
- **Reminders**: no notifications yet ("did you log today?").
- **License**: pick one (e.g. GPL-3.0 or MIT) before publishing the code.
