# Wave 1 — Product Repositioning, Module Core & Flexible Tracker Schedules

Depends on: Current `main` (`v0.2.0`)
Goal: Strip the narrow CGPA-student identity, make the app genuinely modular (extracting Study, Goals, and Journal into first-party modules), and upgrade Core Trackers so non-daily habits work naturally.

---

## Part A: Product Repositioning (Landing Page, README, Onboarding)

### 1. Landing Page (`site/index.html`) & `README.md`
- Remove *"for students in Bangladesh"* and **CGPA** from the hero (`site/index.html` lines 6–12, 68–70) and footer (line 297).
- Reframe hero around the true core:
  - **English direction:** *"A quiet ledger for your days."* / *"Track the habits and work that matter to you—stay focused without noise. Turn on only the modules you need: study, tuition, prayer, workouts, or keep it bare-bones."*
  - **Bangla direction (natural `bn-BD`):** Concise, grounded, everyday Bangladeshi Bangla—no pretentious academic jargon, no stiff literal translation.
- Update `#inside` feature grid (`site/index.html` lines 165–205) to showcase the **Core + Opt-in Modules** model:
  - Core: Flexible Trackers & Streaks, Focus & Calm (with distraction lock coming/built), Daily Check-in, Year-long Ledger & Patterns.
  - Modules (turn on what you need): Study, Tuition, Salat/Namaz, Workouts, Journal & Goals.
- Remove the hardcoded CUET footnote from the front-page highlight (it belongs inside the Study module setup, not on the front door).
- Update `README.md` and `src-tauri/tauri.conf.json` `shortDescription` to match.

### 2. Modular First-Run Onboarding (`src/pages/Welcome.jsx`)
Replace the current `hello -> study -> track -> tour` flow with:
1. **`hello`**: Bondhu intro + Language (`বাংলা` / `English`) + *"Get started"* + *"I already use eBondhu on another device"*.
2. **`modules`**: *"What do you want eBondhu to help with?"*
   - Multi-select cards for available modules (`study`, `tuition`, `salat`, `workout`, `journal`, `goals`) with short 1-line descriptions. Nothing pre-forced except maybe light suggestions; user can leave *all* unchecked for a pure bare-bones tracker!
   - If (and only if) `study` is checked, show an optional inline or sub-step for picking a degree template / grading scale (instead of forcing CUET CSE on every user).
3. **`track`**: Optional starter trackers tailored to their chosen modules (e.g., Reading, Exercise, Water, Focus time—with sensible non-daily defaults like *"Exercise · 3 times a week"*), completely skippable.
4. **`done` / save**: Persist `profile.modules` (array of enabled module IDs) + trackers, set `eb.welcomed = '1'`, land straight on `Today`.

---

## Part B: First-Party Module Architecture

### 1. Persistence & Sync (`src/lib/modules.js`)
Store enabled modules on the existing synced `profile` record (`id: PROFILE_ID`):
```js
{
  id: 'default',
  modules: ['study', 'goals'], // ordered or canonical set of enabled module IDs
  // existing study fields (studies, programId, currentTerm, scale) remain untouched
}
```
- **Legacy migration helper (`resolveEnabledModules(profile)`):**
  - If `Array.isArray(profile?.modules)`: use it directly.
  - Else (upgrading from `v0.2.0`): return `profile?.studies === 'none' ? ['goals', 'journal'] : ['study', 'goals', 'journal']`.
- Helper functions:
  - `useEnabledModules()` hook backed by `useRows('profile')`
  - `isModuleEnabled(modules, id)`
  - `toggleModule(id, enabled)` -> `save('profile', { id: PROFILE_ID, modules: next })`
- **Data safety invariant:** Disabling a module NEVER deletes its rows in Dexie. Re-enabling brings everything right back.

### 2. Module Registry (`src/modules/registry.js`)
Every first-party module registers a descriptor:
```js
export const MODULES = [
  {
    id: 'study',
    name: 'Study',
    desc: 'Courses, syllabus checklists, deadlines, marks and GPA',
    icon: GraduationCap,
    route: '/study',
    navOrder: 10,
    collections: ['subjects', 'tasks', 'marks', 'topics'],
    lazyPage: () => import('../pages/Study.jsx'),
    // Optional slot hooks:
    // todayCard: lazy/component rendered on Today
    // dashboardSection: component rendered on Dashboard
    // settingsSection: component rendered in Settings
  },
  // 'tuition', 'salat', 'workout', 'goals', 'journal'
];
```
*(In Wave 1, `study`, `goals`, and `journal` are wired as real live modules; `tuition`, `salat`, and `workout` plug into this exact same registry in Wave 2 without touching Shell/App/Settings plumbing again.)*

### 3. Shell, Routes, Today, Dashboard, Focus & Settings Refactor
- **`src/App.jsx`**: Keep core routes (`/`, `/dashboard`, `/track`, `/track/:id`, `/tools/*`, `/settings`, `/mini`) static; mount module routes from `MODULES` (if a user navigates to a disabled module URL, redirect cleanly to `/` or show a 1-click "Enable module" prompt).
- **`src/components/Shell.jsx`**:
  - Core nav items: `Today`, `Dashboard`, `Trackers`, `Tools` (plus `Settings` in footer).
  - Enabled module nav items inserted cleanly in `navOrder`.
  - **Mobile bottom tab bar (`tabbar`)**: Keep `Today`, `Trackers`, `Dashboard`, plus the 1st enabled module (or `Tools` if no modules enabled), and put remaining enabled modules + `Tools` + `Settings` in the `More` sheet so the bottom bar never overflows on narrow phones.
- **`src/pages/Today.jsx`**:
  - Render `Due soon` (Study deadlines) ONLY when `study` is enabled.
  - Render `Schedule` calendar card with link to `/study?tab=week` only if `study` is enabled (otherwise keep Today schedule self-contained).
  - Render `GettingStarted` checklist items strictly filtered by enabled modules (no "Add your courses" or "Set a goal" when those modules are off).
  - Add a clean module-card mount point in the Today grid so Wave 2 modules (`tuition`, `salat`, `workout`) drop right in.
- **`src/pages/Dashboard.jsx`**:
  - Conditionally render `Study`, `Goals`, and `Journal` sections only when their respective modules are enabled.
  - Filter `links` ("Wrote in the journal") by enabled modules.
- **`src/tools/Focus.jsx`**:
  - Hide the `Subject` dropdown when `study` is disabled so non-students just see Length + "Working on".
- **`src/pages/Settings.jsx`**:
  - Add a top-level **Modules** section right under Appearance: list every first-party module with icon, short description, and a `<Switch>` toggle.
  - Move the existing `Study` settings section (degree program, grading scale) so it renders ONLY when `study` is enabled.
- **`src/lib/reminders.js`**:
  - Skip deadline reminders when `study` module is disabled.

---

## Part C: Flexible Tracker Schedules

Currently `src/lib/stats.js` only checks `!tracker.days?.length || tracker.days.includes(weekday(dateKey))`.

### 1. Backwards-Compatible Schedule Schema
Add an optional `schedule` object to `trackers` records while keeping legacy `days` fully readable:
```js
// Normalized internal representation via normalizeSchedule(tracker):
// 1. Daily:          { type: 'daily' }
// 2. Fixed weekdays: { type: 'weekdays', days: [1, 3, 5] }          // 0=Sun..6=Sat
// 3. Every N days:   { type: 'interval', every: 2, anchor: 'YYYY-MM-DD', rolling: false }
// 4. X per week:     { type: 'weekly',   times: 3 }                 // Mon–Sun week
// 5. X per month:    { type: 'monthly',  times: 4 }                 // calendar month
```
Migration rule: if `tracker.schedule` is absent:
- `tracker.days?.length` -> `{ type: 'weekdays', days: tracker.days }`
- else -> `{ type: 'daily' }`

### 2. Exact Scheduling & Streak Semantics (`src/lib/stats.js` + `src/lib/insights.js`)

| Schedule Type | When is a day "due"? (`isDue`) | How does `streak()` work? | How does Today display it? |
| --- | --- | --- | --- |
| `daily` | Every day | Consecutive completed days (today optional until end of day) | Standard row |
| `weekdays` | `days.includes(weekday(k))` | Consecutive scheduled days completed (skipping off-days) | Off-days dimmed as *"Not scheduled today"* |
| `interval` (fixed) | `diffDays(k, anchor) >= 0 && diffDays(k, anchor) % every === 0` | Consecutive due interval dates completed | Off-days show *"Next due in N days"* (still loggable early) |
| `interval` (rolling) | Due if no completed entry in the previous `every - 1` days (or never logged since `anchor`) | Consecutive completions spaced at most `every` days apart | Shows *"Due today"* or *"Done yesterday · next in N days"* |
| `weekly` (`times` per week) | Always actionable until weekly quota is met; **not penalized** on individual days | **Consecutive weeks** where `completedDaysInWeek >= times` (current in-progress week counts if met, doesn't break streak if still reachable) | Badge: `2 / 3 this week` (turns calm green once met!) |
| `monthly` (`times` per month) | Always actionable until monthly quota is met | **Consecutive months** where `completedDaysInMonth >= times` | Badge: `2 / 4 this month` |

### 3. Ledger Heatmap & Dashboard Completion (`dayScores`, `trackerStats`)
- **Daily / Weekdays / Fixed Interval:** Unchanged per-day denominator logic.
- **Weekly / Monthly quota trackers:**
  - Never count as "missed" on individual days of the week (so a `3x/week` gym tracker doesn't drag Monday's score down to 50% when you plan to go Tue/Thu/Sat).
  - Instead, logging a quota tracker on a day *adds* positive credit to that day's ledger score, and `trackerStats(tracker, emap, from, to)` computes `rate` as `periodsMet / totalPeriods` (or `doneDays / expectedDays` clipped to `1.0`) so Dashboard percentages stay honest and intuitive.
- Update streak display unit wherever shown: `{n}-day streak` for daily/weekdays/interval vs `{n}-week streak` / `{n}-month streak` for quota trackers.

### 4. UI Updates (`src/components/trackers.jsx`, `src/pages/Today.jsx`, `src/pages/Trackers.jsx`)
- Replace the raw weekday-only picker in `TrackerSheet` with a clean **Schedule** selector:
  - `Every day` | `Specific days` | `Every N days` | `Times per week` | `Times per month`
  - Conditional compact controls: weekday toggles, `Every [2] days` + optional *"Count from last completed day"* switch, or `[3] times per week`.
- Add 1-tap **Quick Templates** row when creating a new tracker (e.g., Reading, Exercise 3x/wk, Water, Push-ups every 2 days, Deep work) so adding common trackers takes seconds.

---

## Verification Checklist for Wave 1
- [ ] Unit tests in `src/lib/stats.test.js` covering all 5 schedule types (`isDue`, `streak`, rolling interval, weekly/monthly quota streaks, `dayScores`, `trackerStats`, legacy `days[]` backwards compatibility).
- [ ] Unit tests in `src/lib/modules.test.js` covering legacy upgrade defaults, toggling modules, and unknown module resilience.
- [ ] `npm test` — all existing 42+ and new tests pass.
- [ ] `npm run lint` — zero errors.
- [ ] `npm run build` and `npm run build:web` — clean builds with zero broken imports.
- [ ] Bangla copy audit against natural `bn-BD` standards for all new/edited strings in `site/index.html` and `src/lib/bn.js`.
