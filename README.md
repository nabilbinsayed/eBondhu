<p align="center">
  <img src="site/img/bondhu-wave.webp" alt="Bondhu, the eBondhu mascot" width="128" />
</p>

<h1 align="center">eBondhu</h1>

<p align="center">
  A quiet, offline-first, modular progress tracker. Bangla first, English too.<br/>
  নিজের মতো করে প্রতিদিনের হিসাব রাখার ফ্রি, অফলাইন-ফার্স্ট ও মডিউলার অ্যাপ।
</p>

<p align="center">
  <a href="#english">English</a> ·
  <a href="#বাংলা">বাংলা</a> ·
  <a href="https://ebondhu.pages.dev">Website</a> ·
  <a href="https://ebondhu.pages.dev/app/">Open Web App</a> ·
  <a href="https://github.com/nabilbinsayed/eBondhu/releases/latest">Download</a>
</p>

---

<a id="english"></a>

## English

**eBondhu** is free, open-source software designed to stay out of your way while you work and keep an honest record of your days. Everything lives in your device's local database. There is no account, no cloud server, no ads, and no tracking.

Start bare-bones with flexible trackers, a focus timer, and your daily ledger. A quick 3-step onboarding lets you pick your language, theme, and modules (no forced degree or GPA setup), and anything switched off stays completely out of sight without deleting your history.

### Core (Always Included)

- **Today**: A compact getting-started strip, pinned trackers, quick to-dos, reusable checklists (daily or one-off), an optional 10-second check-in (mood, energy, sleep), and compact cards for whichever modules you turned on.
- **Flexible Trackers**: Yes/no, numbers, counts, minutes, or 1–5 ratings. Schedules match real life: **daily**, **specific weekdays**, **every N days** (fixed or rolling from last done), **X times per week** (any days, weekly streaks without penalizing off-days), or **X times per month**.
- **Focus Timer, Soundscapes & Focus Lock**:
  - Customizable focus/break timer that can feed minutes straight into duration trackers, plus breathing exercises, short guided meditations, and synthesized offline **ambient soundscapes with a sleep timer** (on Android, powered by a native background `mediaPlayback` service so audio keeps playing with the screen off).
  - **Android Focus Lock (YPT-style)**: Block selected apps (with searchable picker and quick presets) or allow *only* whitelisted apps (calculator, dictionary, PDF reader, phone) during focus sessions, backed by a foreground watchdog with a live countdown notification, distraction block counter, and calm full-screen lock screen.
  - **Desktop Focus Lock (zero-root)**: Watches and warns/closes blocked desktop apps during focus sessions (with a hardcoded OS-process safety list), and pairs with the local [Focus Guard browser extension](extensions/focus-guard/README.md) (`127.0.0.1:47831`) to block distracting websites on Chrome, Brave, Edge, and Firefox without touching `/etc/hosts` or needing admin rights.
  - **Strict Mode**: Optional early-unlock friction (type a short phrase or wait 30 seconds) enforced consistently across Focus, Today, and Quick Dock.
- **Native Android Experience & Reminders**: Smart Android Back navigation (closes sheets, drawers, and sub-views before stepping history), edge-to-edge system bar theme parity, keyboard-aware sheets, haptics, and local `AlarmManager` reminders (daily check-in, upcoming study deadlines, and opt-in offline Salat waqt alerts) that re-arm after reboot, plus quick controls in Settings for Exact Alarms and Unrestricted Battery.
- **Dashboard & Year-Long Ledger**: Week, month, 90-day, year, and all-time comparisons against the matching days of the previous period, weekday patterns, mood correlations, and a touch-friendly 53-week activity grid.
- **Quiet Desktop Presence**: System tray icon with live focus countdown, optional start-minimized-in-tray, and a floating always-on-top **Mini window** (`Alt+Q` inside the app) for ticking Today's trackers, to-dos, checklists, Salat waqts, or Tuition classes in seconds.

### Built-in Modules (Opt-in)

Toggle any module on or off anytime in **Settings → Modules**. Turning one off hides it from navigation, Today, and Dashboard while keeping all saved data intact.

| Module | What it does |
| --- | --- |
| **Tuition** | Track students and batches, 12-class (or custom) billing cycles or calendar months, 1-tap class logging on Today, partial/full fee payments in ৳, pending dues, and monthly earnings. |
| **Salat** | Log five daily waqts (Fajr, Dhuhr/Jumu'ah, Asr, Maghrib, Isha) as Prayed, Jama'at, or Qaza. Includes offline Bangladesh district prayer times (Karachi/Hanafi & Shafi) and opt-in offline Android waqt alerts calculated locally with zero GPS or network calls. |
| **Workout** | Build routines/splits or start from presets, log sets × reps × weight with previous-session hints, screen keep-awake, sticky rest timer (`−15s`/`+15s`/`Skip` + chime), workout history, and personal records. |
| **Study** | Subjects, syllabus checklists, deadlines, schedule, and marks, with **opt-in GPA/CGPA** (off by default, optional degree templates, and calendar imports from Google, Outlook, or Apple Calendar). |
| **Goals** | Longer-term targets updated manually, from a tracker, or from focus minutes. |
| **Journal** | Private daily notes alongside three good things, exportable as Markdown. |

### Your Data, Privacy & Sync

- **Local-first**: Stored in IndexedDB (Dexie) on each device.
- **End-to-end encrypted sync**: Pair your devices once with a QR code or pairing code (supports camera QR scan, image scan, or paste, plus sync key rotation if a device is lost).
  - **Direct device-to-device** in the desktop and Android apps via [iroh](https://iroh.computer) (same Wi-Fi over mDNS, or across the internet with hole punching and encrypted relay fallback).
  - **WebDAV** (Nextcloud, ownCloud, Koofr, etc.) or a **local sync folder** (desktop).
  - **Manual sync file** (`.ebn`) carried by hand.
  - Every bundle is gzip-compressed and encrypted with AES-GCM using a key only your devices hold.
- **Backups & open export**: Single-file backup (plain JSON or passphrase-encrypted `.ebp`), automatic daily backups on desktop (keeps the last 10), and a one-click `.zip` export containing JSON, CSV tables for every collection, and Markdown journal files, readable without eBondhu.
- **Support**: Kaan Pete Roi helpline (`09612-119911`, 3 pm – 3 am daily) is linked in Journal and Settings.

### Download

| Platform | Download |
| --- | --- |
| **Web (PWA)** | [ebondhu.pages.dev/app](https://ebondhu.pages.dev/app/) (works offline after first load) |
| **Windows** | [eBondhu-windows-x64-setup.exe](https://github.com/nabilbinsayed/eBondhu/releases/latest/download/eBondhu-windows-x64-setup.exe) · [.msi](https://github.com/nabilbinsayed/eBondhu/releases/latest/download/eBondhu-windows-x64.msi) |
| **macOS** | [eBondhu-macos.dmg](https://github.com/nabilbinsayed/eBondhu/releases/latest/download/eBondhu-macos.dmg) (Apple Silicon & Intel) |
| **Linux** | [AppImage](https://github.com/nabilbinsayed/eBondhu/releases/latest/download/eBondhu-linux-x86_64.AppImage) · [.deb](https://github.com/nabilbinsayed/eBondhu/releases/latest/download/eBondhu-linux-amd64.deb) · [.rpm](https://github.com/nabilbinsayed/eBondhu/releases/latest/download/eBondhu-linux-x86_64.rpm) |
| **Android** | [eBondhu-android.apk](https://github.com/nabilbinsayed/eBondhu/releases/latest/download/eBondhu-android.apk) |

> Desktop installers are not code-signed yet. On Windows, choose **More info → Run anyway**; on macOS, go to **System Settings → Privacy & Security → Open Anyway**.

### Development & Building

Requirements: Node.js 20+ (and Rust + [Tauri prerequisites](https://tauri.app/start/prerequisites/) for desktop/Android builds).

```bash
npm install
npm run dev          # web app at http://localhost:5173
npm test             # unit tests (schedules, modules, sync, encryption, tuition, salat, workout, focus lock)
npm run lint         # ESLint
npm run build:web    # builds landing page + web app into dist-web/
```

Desktop and Android apps:

```bash
npm run tauri dev    # desktop dev shell
npm run tauri build  # desktop release bundle
npm run apk          # builds arm64 Android APK (requires ANDROID_HOME + NDK)
```

Rust unit tests:

```bash
cd src-tauri && cargo test
```

### Project Layout

```text
src/lib/              data layer (Dexie), LWW merge, sync, backup, encryption, schedules, tuition, salat, workout, focus lock, bn.js
src/modules/          first-party module registry and Today module cards
src/pages/            Today, Dashboard, Trackers, Tuition, Salat, Workout, Study, Goals, Journal, Tools, Settings, Mini, Welcome
src/tools/            focus timer (+ Focus Lock), breathing, soundscapes, meditation
src/components/       shared UI, charts, quick dock, Focus Lock sheet, QR scanner
src-tauri/            Tauri 2 native shell (iroh P2P sync, WebDAV HTTP, desktop Focus Lock & tray, Android Focus Lock Kotlin bridge)
extensions/           Focus Guard MV3 browser extension for desktop website blocking
site/                 static landing page (plain HTML, CSS, JS, bundled fonts)
plans/                architecture and roadmap specs
```

### Releases

Pushing a version tag matching `src-tauri/tauri.conf.json` triggers `.github/workflows/release.yml`, which builds Windows, macOS, Linux, and signed Android packages and publishes a GitHub Release:

```bash
git tag v0.3.1
git push origin v0.3.1
```

Pushing to `main` runs `.github/workflows/deploy.yml`, deploying `dist-web/` to Cloudflare Pages.

### License

eBondhu is free software under the [GNU General Public License v3.0 or later](LICENSE). You may use, study, modify, and share it. Modified distributions must remain under the same license with source available.

---

<a id="বাংলা"></a>

## বাংলা

**eBondhu** ফ্রি ও ওপেন-সোর্স পার্সোনাল প্রগ্রেস ট্র্যাকার। কাজের সময় এটি নীরবে ব্যাকগ্রাউন্ডে থাকে, আর দিন শেষে আপনার অভ্যাস ও কাজের পরিষ্কার হিসাব গুছিয়ে রাখে। সব ডেটা আপনার নিজের ডিভাইসেই সেভ হয়। কোনো অ্যাকাউন্ট, ক্লাউড সার্ভার, বিজ্ঞাপন বা ট্র্যাকিং নেই।

শুরুতে শুধু মূল অ্যাপ নিয়েই ব্যবহার করতে পারেন: ফ্লেক্সিবল ট্র্যাকার, ফোকাস টাইমার আর প্রতিদিনের অগ্রগতির হিসাব। সহজ ৩ ধাপের অনবোর্ডিংয়ে ভাষা, থিম আর দরকারি মডিউল বেছে নিন (কোনো বাধ্যতামূলক ডিগ্রি বা সিজিপিএ সেটআপ নেই)। কোনো মডিউল বন্ধ রাখলে স্ক্রিনে বাড়তি ভিড় থাকবে না, আবার আগের ডেটাও মুছবে না।

### মূল অ্যাপ (সবসময় থাকবে)

- **আজ (Today)**: সংক্ষিপ্ত শুরুর ধাপ, পিন করা ট্র্যাকার, দ্রুত টু-ডু, দৈনিক বা সাধারণ চেকলিস্ট, ঐচ্ছিক ১০ সেকেন্ডের চেক-ইন (মন, এনার্জি, ঘুম) এবং চালু থাকা মডিউলগুলোর সংক্ষিপ্ত কার্ড।
- **ফ্লেক্সিবল ট্র্যাকার**: হ্যাঁ/না, সংখ্যা, গোনা, মিনিট বা ১–৫ রেটিং। বাস্তব রুটিন অনুযায়ী সময়সূচি সেট করা যায়: **প্রতিদিন**, **নির্দিষ্ট বার**, **নির্দিষ্ট দিন পর পর** (স্থির তারিখ বা শেষ করার দিন থেকে হিসাব), **সপ্তাহে কয়েক দিন** (যেকোনো দিন করলেই হবে, বাকি দিনে শাস্তি নেই) অথবা **মাসে কয়েক দিন**।
- **ফোকাস টাইমার, সাউন্ডস্কেপ ও ফোকাস লক**:
  - নিজের মতো সময় সেট করা যায় এমন ফোকাস টাইমার, যা সরাসরি ট্র্যাকারে মিনিট যোগ করতে পারে। সাথে আছে ব্রিদিং, ছোট মেডিটেশন আর **স্লিপ টাইমারসহ অফলাইন অ্যাম্বিয়েন্ট সাউন্ড** (Android-এ নেটিভ ব্যাকগ্রাউন্ড সার্ভিসে চলে, তাই স্ক্রিন বন্ধ থাকলেও বাজতে থাকে)।
  - **Android ফোকাস লক (YPT ধাঁচের)**: সার্চ ও কুইক প্রিসেট দিয়ে বেছে নেওয়া অ্যাপ বন্ধ রাখা যায়, অথবা শুধু দরকারি অ্যাপ (ক্যালকুলেটর, ডিকশনারি, PDF রিডার, ফোন) চালু রেখে বাকি সব সাময়িকভাবে লক করা যায়। সাথে আছে লাইভ কাউন্টডাউন নোটিফিকেশন, আটকানো সংখ্যার হিসাব আর শান্ত ফুল-স্ক্রিন লক পেজ।
  - **ডেস্কটপ ফোকাস লক (রুট ছাড়াই)**: ফোকাস সেশনে ব্লক করা ডেস্কটপ অ্যাপ বন্ধ বা সতর্ক করে, আর [Focus Guard ব্রাউজার এক্সটেনশনের](extensions/focus-guard/README.md) (`127.0.0.1:47831`) মাধ্যমে Chrome, Brave, Edge ও Firefox-এ অপ্রয়োজনীয় ওয়েবসাইট আটকে রাখে। `/etc/hosts` বা অ্যাডমিন অনুমতি ছাড়াই কাজ করে।
  - **স্ট্রিক্ট মোড**: সময়ের আগে ফোকাস থামাতে চাইলে ছোট বাক্য লিখতে হবে বা ৩০ সেকেন্ড অপেক্ষা করতে হবে। ফোকাস পেজ, আজকের পেজ আর কুইক ডক, সব জায়গায় একই নিয়ম চলে।
- **নেটিভ Android অভিজ্ঞতা ও রিমাইন্ডার**: স্মার্ট ব্যাক বাটন (আগে শিট, ড্রয়ার বা সাব-ভিউ বন্ধ হয়), এজ-টু-এজ থিম-সিঙ্কড স্ট্যাটাস বার, কিবোর্ড-অ্যাডাপ্টিভ শিট, হ্যাপটিক ফিডব্যাক আর রিবুট-সাপোর্টসহ লোকাল অ্যালার্ম রিমাইন্ডার (দৈনিক চেক-ইন, ডেডলাইন ও ঐচ্ছিক অফলাইন নামাজের ওয়াক্ত অ্যালার্ট)। সেটিংস থেকেই নির্দিষ্ট সময়ে অ্যালার্ম ও ব্যাটারি অপটিমাইজেশন সেট করা যায়।
- **ড্যাশবোর্ড ও সারা বছরের হিসাব**: সপ্তাহ, মাস, ৯০ দিন, বছর আর শুরু থেকে এখন পর্যন্ত তুলনা, কোন বারে কাজ বেশি হয়, ঘুমের সাথে মুডের সম্পর্ক আর টাচ-ফ্রেন্ডলি ৫৩ সপ্তাহের প্রতিদিনের গ্রিড।
- **নীরব ডেস্কটপ ব্যবহার**: সিস্টেম ট্রেতে চলমান ফোকাস টাইমার, লগইনে মিনিমাইজ হয়ে চালু হওয়ার সুবিধা, আর যেকোনো উইন্ডোর ওপর ভাসমান **মিনি উইন্ডো** (`Alt+Q`)। পুরো অ্যাপ না খুলেই ট্র্যাকার, টু-ডু, নামাজের ওয়াক্ত বা টিউশন ক্লাস লগ করা যায়।

### মডিউল (দরকারমতো চালু করুন)

**সেটিংস → মডিউল** থেকে যেকোনো সময় যেকোনো মডিউল চালু বা বন্ধ করতে পারবেন। বন্ধ করলে মেনু ও আজকের পেজ থেকে সরে যাবে, কিন্তু ডেটা থেকে যাবে।

| মডিউল | কী করা যায় |
| --- | --- |
| **টিউশন** | ছাত্র বা ব্যাচের তালিকা, ১২ ক্লাস (বা নিজের নির্ধারিত) সাইকেল বা মাসিক হিসাব, আজকের পেজ থেকে এক ট্যাপে ক্লাস লগ, আংশিক বা পূর্ণ বেতন (৳), বকেয়া আর মাসিক আয়ের হিসাব। |
| **নামাজ** | পাঁচ ওয়াক্ত নামাজ (ফজর, জোহর/জুমা, আসর, মাগরিব, ইশা) পড়া, জামাত বা কাজা হিসেবে লগ করা যায়। ইন্টারনেট বা GPS ছাড়াই বাংলাদেশের জেলাভিত্তিক অফলাইন ওয়াক্তের সময় (হানাফি ও শাফেয়ী) ও ঐচ্ছিক অফলাইন রিমাইন্ডার। |
| **ওয়ার্কআউট** | নিজের রুটিন বা টেমপ্লেট থেকে শুরু, সেট × রেপ × ওজন লগ, আগের সেশনের তুলনা, সেশন চলাকালে স্ক্রিন চালু রাখা, স্টিকি রেস্ট টাইমার (`−15s`/`+15s`/`বাদ দিন`), হিস্ট্রি আর পার্সোনাল রেকর্ড। |
| **পড়াশোনা** | বিষয়, সিলেবাস চেকলিস্ট, ডেডলাইন, সময়সূচি ও নম্বর। **জিপিএ/সিজিপিএ ঐচ্ছিক** (ডিফল্টে বন্ধ, চাইলে ডিগ্রি টেমপ্লেট ও Google Calendar, Outlook বা Apple Calendar থেকে সূচি আনতে পারবেন)। |
| **লক্ষ্য** | দীর্ঘমেয়াদি লক্ষ্য, যা নিজে আপডেট করে বা ট্র্যাকার ও ফোকাস টাইম থেকে নিজে থেকেই বাড়ে। |
| **ডায়েরি** | প্রতিদিনের ব্যক্তিগত নোট আর ভালো লাগা তিনটি বিষয়। Markdown ফাইলে এক্সপোর্ট করা যায়। |

### ডেটা, প্রাইভেসি ও সিঙ্ক

- **অফলাইন-ফার্স্ট**: সব ডেটা প্রতিটি ডিভাইসের লোকাল ডেটাবেসে (IndexedDB) থাকে।
- **এন্ড-টু-এন্ড এনক্রিপ্টেড সিঙ্ক**: QR কোড স্ক্যান বা পেয়ারিং কোড দিয়ে একবার ডিভাইস যুক্ত করলেই সিঙ্ক শুরু হয়। কোনো ডিভাইস হারালে সিঙ্ক কী বদলে নেওয়া যায়।
  - ডেস্কটপ ও অ্যান্ড্রয়েড অ্যাপে [iroh](https://iroh.computer)-এর মাধ্যমে **সরাসরি ডিভাইস-টু-ডিভাইস সিঙ্ক** (একই Wi-Fi বা ইন্টারনেটে এনক্রিপ্টেড রিলেসহ)।
  - **WebDAV** (Nextcloud, ownCloud, Koofr ইত্যাদি) অথবা ডেস্কটপে **লোকাল সিঙ্ক ফোল্ডার**।
  - হাতে করে নেওয়ার জন্য **সিঙ্ক ফাইল** (`.ebn`)।
  - ডিভাইস ছাড়ার আগেই প্রতিটি বান্ডেল AES-GCM দিয়ে এনক্রিপ্ট হয়।
- **ব্যাকআপ ও ওপেন এক্সপোর্ট**: এক ফাইলে ব্যাকআপ (সাধারণ JSON বা পাসফ্রেজে লক করা `.ebp`), ডেস্কটপে দৈনিক অটো ব্যাকআপ (শেষ ১০টি রাখা হয়), আর এক ক্লিকে `.zip` এক্সপোর্ট (JSON, প্রতিটি টেবিলের CSV এবং Markdown ডায়েরি)। eBondhu ছাড়াও আপনার ডেটা পড়তে পারবেন।
- **মানসিক সহায়তা**: কান পেতে রই হেল্পলাইন (`09612-119911`, প্রতিদিন বিকেল ৩টা থেকে রাত ৩টা) ডায়েরি ও সেটিংসে যুক্ত আছে।

### ডাউনলোড

| প্ল্যাটফর্ম | ডাউনলোড লিংক |
| --- | --- |
| **ওয়েব (PWA)** | [ebondhu.pages.dev/app](https://ebondhu.pages.dev/app/) (একবার লোড হলে অফলাইনেও চলে) |
| **Windows** | [eBondhu-windows-x64-setup.exe](https://github.com/nabilbinsayed/eBondhu/releases/latest/download/eBondhu-windows-x64-setup.exe) · [.msi](https://github.com/nabilbinsayed/eBondhu/releases/latest/download/eBondhu-windows-x64.msi) |
| **macOS** | [eBondhu-macos.dmg](https://github.com/nabilbinsayed/eBondhu/releases/latest/download/eBondhu-macos.dmg) (Apple Silicon ও Intel) |
| **Linux** | [AppImage](https://github.com/nabilbinsayed/eBondhu/releases/latest/download/eBondhu-linux-x86_64.AppImage) · [.deb](https://github.com/nabilbinsayed/eBondhu/releases/latest/download/eBondhu-linux-amd64.deb) · [.rpm](https://github.com/nabilbinsayed/eBondhu/releases/latest/download/eBondhu-linux-x86_64.rpm) |
| **Android** | [eBondhu-android.apk](https://github.com/nabilbinsayed/eBondhu/releases/latest/download/eBondhu-android.apk) |

> ডেস্কটপ অ্যাপ এখনো কোড-সাইন করা হয়নি। Windows-এ প্রথমবার চালু করতে **More info → Run anyway** এবং macOS-এ **System Settings → Privacy & Security → Open Anyway** বেছে নিন।

### ডেভেলপমেন্ট ও বিল্ড

প্রয়োজনীয় টুলস: Node.js 20+ (ডেস্কটপ ও অ্যান্ড্রয়েড বিল্ডের জন্য Rust এবং [Tauri prerequisites](https://tauri.app/start/prerequisites/))।

```bash
npm install
npm run dev          # http://localhost:5173 ঠিকানায় ওয়েব অ্যাপ
npm test             # ইউনিট টেস্ট
npm run lint         # ESLint
npm run build:web    # dist-web/ ফোল্ডারে ল্যান্ডিং পেজ ও ওয়েব অ্যাপ বিল্ড
```

ডেস্কটপ ও অ্যান্ড্রয়েড অ্যাপ:

```bash
npm run tauri dev    # ডেস্কটপ ডেভেলপমেন্ট মোড
npm run tauri build  # ডেস্কটপ রিলিজ বিল্ড
npm run apk          # arm64 অ্যান্ড্রয়েড APK বিল্ড (ANDROID_HOME ও NDK লাগবে)
```

### লাইসেন্স

eBondhu [GNU General Public License v3.0 or later](LICENSE)-এর অধীনে প্রকাশিত ফ্রি সফটওয়্যার। আপনি এটি ব্যবহার, পড়া, পরিবর্তন ও শেয়ার করতে পারবেন। পরিবর্তিত সংস্করণ বিতরণ করলে তা একই লাইসেন্স ও সোর্স কোডসহ দিতে হবে।
