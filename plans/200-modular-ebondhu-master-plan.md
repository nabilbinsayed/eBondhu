# eBondhu 2.0: Modular Personal Ledger & Focus Companion

Status: Planned (ready for agentic execution)
Supersedes framing in: `plans/100-local-first-rebuild.md` (keeps its local-first engine, sync, encryption, and open-export foundation intact)

## 1. Product Reset

What eBondhu **is**:
- A quiet, offline-first personal ledger and progress companion that stays out of your way and lets you get work done.
- Built on a single local database (Dexie/IndexedDB) with zero accounts, zero cloud lock-in, end-to-end encrypted P2P/WebDAV/folder sync, and open export.
- **Modular by default (first-party modules, Ubuntu-style):** a lean Core that every user gets, plus built-in optional modules you turn on only if they match your life. Disabled modules are invisible in navigation, Today, Dashboard, Focus, and Settings, and toggling one off never deletes your history.

What eBondhu **is not**:
- Not a CGPA-obsessed academic tracker pretending every user is a university GPA maximizer.
- Not a noisy productivity suite that forces seven tabs on someone who only wants habits + tuition tracking.
- Not an untrusted third-party plugin marketplace (first-party modules give us zero sandboxing risk, uniform Bangla/English quality, and guaranteed cross-device sync/backup compatibility).

## 2. Core vs. First-Party Modules

Rule of thumb:
- **Core Tracker** = *"Did I do X / how much X?"* (reading, water, push-ups, walking, coding minutes). Handled by Core Trackers with flexible schedules + quick templates.
- **First-Party Module** = *"Has its own domain entities and workflow a generic tracker cannot cleanly model."*

| Layer | Component | Notes |
| --- | --- | --- |
| **Core (always on)** | `Today` | Daily focus: pinned trackers, quick to-dos/checklists, optional check-in, and slots rendered *only* by enabled modules |
| **Core (always on)** | `Trackers` | Upgraded with flexible schedules (daily, weekdays, every N days, X times/week, X times/month) + starter templates |
| **Core (always on)** | `Dashboard` | 1-year ledger heatmap, trends, weekday patterns, plus summary sections from enabled modules |
| **Core (always on)** | `Tools` | Focus timer (+ Focus Lock on native apps), breathing, soundscapes, meditation |
| **Core (always on)** | `Settings` | Language, theme, **Modules**, calendars, devices/sync, backup/export, reminders |
| **Module (opt-in)** | `study` | Existing Study feature (courses, syllabus, deadlines, marks, GPA/CGPA) extracted cleanly behind the module boundary |
| **Module (opt-in)** | `tuition` | Student/batch management, class-cycle counter (e.g. 12 classes/cycle), 1-tap class log, fee status & monthly income |
| **Module (opt-in)** | `salat` | 5 daily waqts (Fajr–Isha), Jama'at/Qaza/Sunnah toggles, offline Bangladesh district prayer times (zero GPS/network) |
| **Module (opt-in)** | `workout` | Splits/routines, exercises with sets × reps × weight, built-in rest timer, progressive overload history |
| **Module (opt-in)** | `journal` | Existing private Journal + 3 good things, toggleable so minimalists can hide it |
| **Module (opt-in)** | `goals` | Existing Goals page, toggleable (and aware of enabled modules) |

### Backwards Compatibility for Existing Users
- Users who already completed onboarding (`eb.welcomed === '1'`) and have no `profile.modules` field yet automatically inherit `['study', 'goals', 'journal']` if they have study data (or `['goals', 'journal']` if `profile.studies === 'none'`), so nobody loses existing tabs on upgrade.
- New users pick their modules in the redesigned 3-step onboarding and start with only what they asked for.

## 3. Agentic Execution Waves

Sized for **agentic execution** (parallelizable work, deterministic verification via unit tests, build checks, and Rust/Kotlin compilation) rather than human sprint weeks.

| Wave | Plan Doc | Scope | Agentic Complexity | Verification Gate |
| --- | --- | --- | --- | --- |
| **Wave 1** | [`210-reposition-and-module-core.md`](./210-reposition-and-module-core.md) | Rebrand landing page & README (kill CGPA hero), modular onboarding, Module Registry + Settings UI, extract `study`/`goals`/`journal` into modules, flexible tracker schedules (`every N days`, `X/week`, `X/month`) | Low–Medium (pure JS/React/HTML/CSS) | `npm test` (new schedule + module tests), `npm run lint`, `npm run build && npm run build:web` |
| **Wave 2** | [`220-first-party-modules.md`](./220-first-party-modules.md) | Build `tuition`, `salat`, and `workout` modules end-to-end (Dexie v4 schema, sync/merge/export integration, Today cards, full pages, Dashboard sections, natural Bangladeshi Bangla copy) | Medium (pure JS/React + offline solar math) | `npm test` (tuition cycle/fee math, salat prayer-time accuracy for BD cities, workout volume math, sync round-trip), `npm run lint`, `npm run build` |
| **Wave 3** | [`230-focus-lock-and-quiet-presence.md`](./230-focus-lock-and-quiet-presence.md) | YPT-style Android Focus Lock (Kotlin Tauri plugin: UsageStats + overlay + foreground service + allowlist/blocklist + Strict Mode), Desktop Focus Lock (Rust process watcher + local IPC + MV3 browser extension) | High (native Kotlin/Android + Rust + WebExtension; device testing required for Android permissions) | `cargo test` in `src-tauri`, Android APK Gradle build, browser extension manifest validation, manual verification on Linux + Android device |
| **Wave 4** | [`230-focus-lock-and-quiet-presence.md`](./230-focus-lock-and-quiet-presence.md) | Quiet background presence: desktop autostart-to-tray, live focus countdown in tray, upgraded Mini window with module quick-ticks, Android notification quick actions | Medium (Tauri desktop/mobile polish) | `cargo check`, `npm run build`, desktop tray smoke test |

## 4. Cross-Cutting Invariants

Every wave must preserve these rules:
1. **Local-first & zero accounts:** No backend, no telemetry, no GPS/location permissions (Salat uses user-selected city coordinates).
2. **Automatic sync & open export:** Every new Dexie table is added to `COLLECTIONS` in `src/lib/merge.js`, automatically gaining LWW merge, iroh P2P sync, WebDAV/folder sync, encrypted backups, and JSON/CSV export.
3. **Unknown-collection tolerance:** `mergeSnapshot` already iterates `COLLECTIONS`; new tables default safely to empty arrays when syncing with older backups/clients.
4. **Bangla-first, natural `bn-BD`:** All UI strings and landing copy use natural Bangladeshi Bangla (no stiff translationese or West Bengal bleed) alongside clean English.
5. **Calm aesthetic:** Preserve the existing *khata* design language: muted paper surfaces, red margin line, ink-green accent, zero guilt-tripping UX, zero notification spam.
6. **Tests stay fast:** Keep all domain logic (tracker scheduling, tuition cycles, solar prayer times, workout stats, focus lock rules) as pure functions in `src/lib/` tested with `node --test`.
