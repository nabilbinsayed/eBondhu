# Wave 2: First-Party Modules (Tuition, Salat & Workout)

Depends on: Wave 1 (`src/modules/registry.js`, `profile.modules`)
Goal: Ship three genuinely useful, locally synced first-party modules tailored to real everyday needs in Bangladesh, each with its own domain data model, Today card, dedicated page, Dashboard summary, and open CSV/JSON export.

---

## Database & Sync Schema (`db.version(4)`)

Add new tables in `src/lib/db.js` and register them in `COLLECTIONS` in `src/lib/merge.js`:
```js
db.version(4).stores({
  // Tuition module
  tuition_batches: 'id, updatedAt',
  tuition_classes: 'id, batchId, date, updatedAt',
  tuition_payments: 'id, batchId, date, updatedAt',
  // Salat module
  salat_logs: 'id, date, updatedAt',
  // Workout module
  workout_routines: 'id, updatedAt',
  workout_logs: 'id, routineId, date, updatedAt',
});
```
Also update `remove()` in `src/lib/db.js` to preserve secondary index keys (`batchId`, `routineId`) on tombstones so sync queries remain fast. Because all 6 tables use standard `{ id, createdAt, updatedAt, deleted, deviceId }` records and live in `COLLECTIONS`, **iroh P2P sync, WebDAV, folder sync, encrypted backups, and CSV/JSON zip export work automatically**.

---

## Module 1: Tuition Tracker (`id: 'tuition'`)

### Why It Exists
University students and private tutors in Bangladesh commonly juggle 2–6 tuitions with fixed class cycles (usually 12 or 16 classes = 1 month's salary). People currently lose track of class counts and unpaid cycles in messy notes.

### Data Model
1. **`tuition_batches`**:
   ```js
   {
     id, name,               // e.g. "Rafi (Class 10)" or "HSC Physics Batch"
     subject,                // e.g. "Math & Physics"
     location,               // optional, e.g. "Dhanmondi 27" or "Online"
     days: [6, 1, 3],        // scheduled weekdays (0=Sun..6=Sat), empty = flexible
     time: '17:00',          // optional HH:mm
     billingMode: 'classes', // 'classes' (e.g. 12 classes = 1 cycle) | 'monthly'
     classesPerCycle: 12,    // used when billingMode === 'classes'
     fee: 6000,              // BDT (৳) per cycle/month
     currency: 'BDT',
     contact: '',            // optional guardian phone / note (stays strictly local)
     archived: false,
     order: 0,
   }
   ```
2. **`tuition_classes`**:
   ```js
   {
     id, batchId, date,      // local YYYY-MM-DD
     cycle: 1,               // cycle number this class belongs to (auto-assigned)
     topic: '',              // optional note ("Trigonometry ch 8")
     durationMin: 60,        // optional
     status: 'done',         // 'done' | 'missed' | 'extra'
   }
   ```
3. **`tuition_payments`**:
   ```js
   {
     id, batchId, date,      // date received
     cycle: 1,               // cycle number (or 'YYYY-MM' for monthly mode)
     amount: 6000,           // supports partial payments (sum payments per cycle vs fee)
     note: '',               // e.g. "bKash" / "Cash"
   }
   ```

### Pure Logic (`src/lib/tuition.js`)
- `batchSummary(batch, classes, payments, refDate)`:
  - In `classes` mode: groups `done`/`extra` classes into cycles of `classesPerCycle` (or uses explicit `cycle`). Computes `currentCycle`, `classesInCycle` (e.g. `10 / 12`), `remainingClasses`, `completedCycles`, `dueCycles` (cycles where `paid < fee`), `totalDue`, `totalEarned`.
  - In `monthly` mode: tracks current calendar month's classes taken + payment status for active months.
- `todaysBatches(batches, classes, dateKey)`: returns batches scheduled on `dateKey` + whether today's class is already logged.
- `monthlyEarnings(payments, monthKey)` and `periodTuitionStats(batches, classes, payments, from, to)`.

### UX
- **Today card** (when `tuition` enabled): Lists today's scheduled tuitions with 1-tap **"Class done"** toggle + compact cycle counter (`9/12`) + amber **"Fee due"** chip when a cycle completes without full payment.
- **Tuition page (`/tuition`)**:
  - Top summary strip: *Classes this month*, *Earned this month (৳)*, *Pending dues (৳)*.
  - Batch cards with visual cycle progress bar (`10 / 12 classes`), 1-tap **+ Log class**, **Record payment**, and tap-through to Batch Detail (class history with topics, payment ledger, edit/archive).
- **Dashboard section**: Monthly tuition classes count + earnings summary (kept clean and optional; can blur/hide money figures with a privacy toggle if desired).

---

## Module 2: Salat / Namaz Tracker (`id: 'salat'`)

### Why It Exists
A generic "Prayer 5/5" counter misses which waqts you consistently miss (e.g., Fajr vs Asr) and can't tell you when the next waqt starts offline.

### Data Model
1. **`salat_logs`** (one record per local date, `id: date` for conflict-free daily lookup):
   ```js
   {
     id: '2026-12-11',
     date: '2026-12-11',
     waqts: {
       fajr:    'prayed', // null | 'prayed' | 'jamaat' | 'qaza'
       dhuhr:   'jamaat', // (displayed as Jumu'ah on Fridays)
       asr:     'prayed',
       maghrib: 'prayed',
       isha:    null,
     },
     sunnah: false,       // optional extra flag if user enables sunnah/nafl tracking
     note: '',            // optional
   }
   ```
2. **Settings on `profile.salat`**:
   ```js
   {
     city: 'dhaka',       // preset from BD districts/divisions or custom lat/lng
     madhab: 'hanafi',    // 'hanafi' (default for BD) | 'shafi'
     method: 'karachi',   // University of Islamic Sciences, Karachi (standard in BD: Fajr 18°, Isha 18°)
     showTimes: true,
     trackJamaat: true,   // cycle tap: empty -> prayed -> jamaat (or simple toggle if off)
   }
   ```

### Offline Prayer Time Engine (`src/lib/salat.js`)
- Pure-JS astronomical solar calculation (~120 lines, zero external API, zero network, zero GPS permission):
  - Computes `fajr`, `sunrise`, `dhuhr`, `asr` (Hanafi shadow factor 2 / Shafi 1), `maghrib`, `isha` for any `(date, lat, lng, tzOffset, method, madhab)`.
  - Built-in coordinate table for Bangladesh divisions & major districts (Dhaka, Chattogram, Sylhet, Rajshahi, Khulna, Barishal, Rangpur, Mymensingh, Cumilla, Gazipur, Narayanganj, Cox's Bazar, Bogura, Jashore, Dinajpur, Tangail, Noakhali, etc.) + optional custom lat/lng.
  - Helper `currentAndNextWaqt(times, now)` to highlight the active waqt gently.
- **Verification test:** Compare calculated times for Dhaka and Chattogram against known Islamic Foundation Bangladesh / Karachi-Hanafi reference tables within ±2 minutes across winter and summer solstices.

### UX
- **Today card** (when `salat` enabled):
  - Clean 5-pill horizontal row (`Fajr`, `Dhuhr`/`Jumu'ah`, `Asr`, `Maghrib`, `Isha`) with subtle time label underneath when `showTimes` is on.
  - Tap once = Prayed (ink green); long-press or quick-popover = Jama'at / Qaza / Clear. No harsh red X's; unlogged waqts stay calm neutral paper.
- **Salat page (`/salat`)**:
  - Today's waqt schedule with next-waqt countdown.
  - 7-day & 30-day waqt-by-waqt grid (shows immediately if e.g. Fajr needs attention without nagging).
  - City / Madhab selector inline (no hunting through Settings).
- **Dashboard section**: Period completion by waqt (e.g., `Fajr 72%`, `Dhuhr 95%`, ...), plus optional inclusion in daily ledger activity.

---

## Module 3: Workout Tracker (`id: 'workout'`)

### Why It Exists
Casual exercise ("worked out today") belongs in Core Trackers with a `3x/week` schedule. The Workout module is for users who actually track routines/splits, exercises, sets, reps, weight, and progressive overload.

### Data Model
1. **`workout_routines`**:
   ```js
   {
     id, name,            // e.g. "Push Day", "Upper Body", "Home Bodyweight"
     days: [6, 2],        // optional scheduled weekdays
     exercises: [
       { id, name: 'Push-ups', kind: 'reps', targetSets: 3, targetReps: 15, restSec: 60 },
       { id, name: 'Bench Press', kind: 'weight', targetSets: 3, targetReps: 8, restSec: 90 },
       { id, name: 'Plank', kind: 'duration', targetSets: 3, targetSec: 60, restSec: 45 },
     ],
     archived: false,
     order: 0,
   }
   ```
2. **`workout_logs`**:
   ```js
   {
     id, routineId, routineName, date,
     durationMin: 45,
     exercises: [
       {
         name: 'Bench Press',
         kind: 'weight',
         sets: [{ reps: 8, weight: 50, done: true }, { reps: 8, weight: 50, done: true }],
       },
     ],
     note: '',
   }
   ```

### Pure Logic (`src/lib/workout.js`)
- `lastExercisePerformance(logs, exerciseName)`: fetches the most recent logged sets for progressive overload hints (`Last: 50 kg × 8, 8, 7`).
- `sessionVolume(log)` (total `reps * weight` for weighted exercises, total reps for bodyweight) and `personalRecords(logs)`.
- Starter routine presets (Push / Pull / Legs, Home Bodyweight) so users don't stare at a blank screen.

### UX
- **Today card** (when `workout` enabled): Shows today's scheduled split (or "Next up" rotation) with a 1-tap **"Start workout"** button, or completed summary if already logged today.
- **Workout page (`/workout`)**:
  - Active session logger: fast set table with prefilled last-session weights/reps, 1-tap checkmark per set, and an unobtrusive inline **rest countdown timer** (auto-starts when ticking a set).
  - Routines tab: create/edit splits or pick from presets.
  - History tab: past workouts + per-exercise progression & PRs.
- **Dashboard section**: Sessions completed, total active minutes, top PRs / weekly consistency.

---

## Verification Checklist for Wave 2
- [ ] Unit tests: `src/lib/tuition.test.js` (cycle rollover, partial payments, overdue calculation, monthly mode).
- [ ] Unit tests: `src/lib/salat.test.js` (Dhaka & Chattogram solar times verified against reference tables across seasons, Friday Jumu'ah handling, weekly breakdown).
- [ ] Unit tests: `src/lib/workout.test.js` (progressive overload lookup, volume & PR calculation).
- [ ] Sync/backup/export test updated in `src/lib/backup.test.js` and `src/lib/db.test.js` verifying all 6 new collections round-trip through encrypted snapshots and CSV zip export.
- [ ] All UI strings added to `src/lib/bn.js` in natural Bangladeshi Bangla.
- [ ] `npm test`, `npm run lint`, `npm run build` all pass cleanly.
