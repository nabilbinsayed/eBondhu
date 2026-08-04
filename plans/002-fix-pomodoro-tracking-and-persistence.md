# Plan 002: Fix Pomodoro session tracking, persistence, and double-counting

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md`.
>
> **Drift check (run first)**: `git diff --stat adf6372..HEAD -- src/pages/Pomodoro.jsx server/routes/telemetry.js server/jobs/dailyRollup.js`
> If any in-scope file changed since this plan was written, compare the
> "Current state" excerpts against the live code before proceeding; on a
> mismatch, treat it as a STOP condition.

## Status

- **Priority**: P0
- **Effort**: M
- **Risk**: MED
- **Depends on**: plans/001-fix-timestamp-format-mismatch.md
- **Category**: bug
- **Planned at**: commit `adf6372`, 2026-08-04

## Why this matters

The Pomodoro page has three interconnected bugs that make the "Focus Overview" panel unreliable:

1. **Sessions and minutes reset on navigation**: `sessionsCompleted` is React state initialized to `0` — never fetched from the server. Navigating away and back resets the count.
2. **Double counting of focus minutes**: When a work timer completes, the client fires BOTH `pomodoro_complete` (with `duration_min`) AND `focus_minutes_logged` (with `minutes`). The daily rollup aggregates BOTH event types, doubling the focus minutes.
3. **Custom timer settings not persisted**: `workTime`, `shortBreakTime`, `longBreakTime` reset to defaults (25/5/15) on every page load.

Evidence from live DB: event IDs 84-87 show `pomodoro_complete` and `focus_minutes_logged` fired at the exact same millisecond for the same session.

## Current state

- `src/pages/Pomodoro.jsx` — the Pomodoro timer page (374 lines).

Excerpt from `src/pages/Pomodoro.jsx:15-24`:
```jsx
const [mode, setMode] = useState('work'); // work, short, long
const [workTime, setWorkTime] = useState(25);
const [shortBreakTime, setShortBreakTime] = useState(5);
const [longBreakTime, setLongBreakTime] = useState(15);

const [timeLeft, setTimeLeft] = useState(25 * 60);
const [isActive, setIsActive] = useState(false);
const [sessionsCompleted, setSessionsCompleted] = useState(0);
```

Excerpt from `src/pages/Pomodoro.jsx:93-117` (handleTimerComplete):
```jsx
const handleTimerComplete = () => {
    if (mode === 'work') {
      setSessionsCompleted(prev => prev + 1);
      trackEvent('pomodoro_complete', { duration_min: workTime, mode: 'work', goal_id: selectedGoalId || null });
      trackEvent('focus_minutes_logged', { minutes: workTime, source: 'pomodoro' });
      // ...
```

Excerpt from `src/pages/Pomodoro.jsx:302-310` (Focus Overview UI):
```jsx
<div style={{ fontSize: '1.75rem', fontWeight: 900, color: 'var(--primary-500)' }}>{sessionsCompleted}</div>
<div style={{ fontSize: '0.75rem', ... }}>Sessions Today</div>
...
<div style={{ fontSize: '1.75rem', fontWeight: 900, color: 'var(--accent-400)' }}>{sessionsCompleted * workTime}</div>
<div style={{ fontSize: '0.75rem', ... }}>Focus Minutes</div>
```

- `server/routes/telemetry.js` — event recording endpoint. No `/api/pomodoro/stats` endpoint exists.
- `server/jobs/dailyRollup.js:23-29` — aggregates focus minutes from both `pomodoro_complete` and `focus_minutes_logged`.

**Repo conventions**: React functional components with hooks, `import` statements (ESM), inline styles. API calls use `api.get()` / `api.post()` from `src/services/api.js`. Telemetry uses `trackEvent()` from `src/services/telemetry.js`.

## Commands you will need

| Purpose   | Command                  | Expected on success |
|-----------|--------------------------|---------------------|
| Dev server | `npm run dev`           | Vite starts         |
| Backend   | `npm --prefix server start` | Server on :5000  |
| Tests     | `npm --prefix server test` | all 63 pass       |

## Scope

**In scope**:
- `src/pages/Pomodoro.jsx` — remove duplicate event, add server fetch, persist settings
- `server/routes/telemetry.js` — add `GET /api/pomodoro/stats` endpoint
- `server/jobs/dailyRollup.js` — remove `focus_minutes_logged` from focus minutes aggregation (for pomodoro; keep it for soundscapes which correctly use it)

**Out of scope**:
- `src/pages/Soundscapes.jsx` — Soundscapes correctly fires only `focus_minutes_logged` for its own sessions. Do NOT change this.
- `server/routes/insights.js` — handled in Plan 008.
- Timer closure fix — handled in Plan 005.

## Steps

### Step 1: Remove the duplicate `focus_minutes_logged` event from Pomodoro.jsx

In `src/pages/Pomodoro.jsx`, inside `handleTimerComplete()`, remove this line:

```jsx
trackEvent('focus_minutes_logged', { minutes: workTime, source: 'pomodoro' });
```

The `pomodoro_complete` event already carries `duration_min` which the rollup reads. The `focus_minutes_logged` event should only be used by Soundscapes (which uses it with `source: 'soundscapes'`).

Also update `dailyRollup.js` to be more defensive: in the `focusMinutes` aggregation (line 24), keep `focus_minutes_logged` in the filter but add a dedup check so that if both events exist for the same timestamp they aren't double-counted. The simplest fix: since we're removing the duplicate event from the client, the rollup logic can stay as-is and will naturally stop double-counting.

**Verify**: Save and reload Pomodoro page. Complete a test timer. Check browser Network tab — only one event request should fire (not two) for `pomodoro_complete`.

### Step 2: Add `GET /api/pomodoro/stats` endpoint

Add the following route to `server/routes/telemetry.js`:

```js
// Today's pomodoro stats — sessions count and total focus minutes.
router.get('/api/pomodoro/stats', authenticateToken, async (req, res) => {
  try {
    const db = await getDatabaseConnection();
    const today = new Date().toISOString().replace('T', ' ').slice(0, 10);
    const startTs = today + ' 00:00:00';
    const endTs = today + ' 23:59:59';
    
    const rows = await db.all(
      "SELECT payload_json FROM events WHERE user_id = ? AND event_type = 'pomodoro_complete' AND server_ts >= ? AND server_ts <= ?",
      [req.user.id, startTs, endTs]
    );
    
    let sessionsToday = rows.length;
    let focusMinutesToday = 0;
    for (const row of rows) {
      try {
        const p = JSON.parse(row.payload_json || '{}');
        focusMinutesToday += Number(p.duration_min) || Number(p.minutes) || 25;
      } catch {
        focusMinutesToday += 25;
      }
    }
    
    res.json({ sessionsToday, focusMinutesToday });
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});
```

**Note**: This uses the SQLite-compatible timestamp format from Plan 001. If Plan 001 hasn't been applied yet, use `.slice(0, 10)` for the date portion only and compare against `substr(server_ts, 1, 10)` in the query.

**Verify**: `curl -H "Authorization: Bearer <token>" http://localhost:5000/api/pomodoro/stats` → returns `{ sessionsToday: N, focusMinutesToday: M }`.

### Step 3: Persist custom timer settings in localStorage

In `src/pages/Pomodoro.jsx`, replace the plain `useState` calls for durations with localStorage-backed state:

```jsx
const [workTime, setWorkTime] = useState(() => {
  const saved = localStorage.getItem('pomodoro_workTime');
  return saved ? Number(saved) : 25;
});
const [shortBreakTime, setShortBreakTime] = useState(() => {
  const saved = localStorage.getItem('pomodoro_shortBreakTime');
  return saved ? Number(saved) : 5;
});
const [longBreakTime, setLongBreakTime] = useState(() => {
  const saved = localStorage.getItem('pomodoro_longBreakTime');
  return saved ? Number(saved) : 15;
});
```

Add a `useEffect` to persist changes:

```jsx
useEffect(() => {
  localStorage.setItem('pomodoro_workTime', workTime);
  localStorage.setItem('pomodoro_shortBreakTime', shortBreakTime);
  localStorage.setItem('pomodoro_longBreakTime', longBreakTime);
}, [workTime, shortBreakTime, longBreakTime]);
```

**Verify**: Change Work Focus to 10 minutes, refresh the page — the input should still show 10.

### Step 4: Fetch today's stats from the server on mount

Add state variables and a fetch effect in `src/pages/Pomodoro.jsx`:

```jsx
const [sessionsToday, setSessionsToday] = useState(0);
const [focusMinutesToday, setFocusMinutesToday] = useState(0);

useEffect(() => {
  api.get('/api/pomodoro/stats')
    .then(data => {
      if (data) {
        setSessionsToday(data.sessionsToday || 0);
        setFocusMinutesToday(data.focusMinutesToday || 0);
      }
    })
    .catch(() => {}); // Best-effort; don't block the timer
}, []);
```

Remove the old `sessionsCompleted` state variable entirely.

In `handleTimerComplete()`, after the `trackEvent` call succeeds, update the local counters:

```jsx
setSessionsToday(prev => prev + 1);
setFocusMinutesToday(prev => prev + workTime);
```

### Step 5: Update the Focus Overview UI

Replace the old `sessionsCompleted` references in the JSX:

```jsx
// Sessions Today
<div style={{ fontSize: '1.75rem', fontWeight: 900, color: 'var(--primary-500)' }}>{sessionsToday}</div>

// Focus Minutes
<div style={{ fontSize: '1.75rem', fontWeight: 900, color: 'var(--accent-400)' }}>{focusMinutesToday}</div>
```

**Verify**: Complete a 1-minute test timer. "Sessions Today" should increment to 1. "Focus Minutes" should show 1. Refresh the page — both should persist (fetched from server).

## Test plan

- Existing server tests (`npm --prefix server test`) should continue to pass.
- Manual test: set workTime=1, complete a session, verify sessions=1 and minutes=1. Refresh → still 1/1.
- Manual test: set workTime=25, complete another → sessions=2, minutes=26. Refresh → still 2/26.

## Done criteria

- [ ] `npm --prefix server test` exits 0
- [ ] Only one telemetry event (`pomodoro_complete`) fires per completed work session (no `focus_minutes_logged` from Pomodoro)
- [ ] `GET /api/pomodoro/stats` returns correct session count and minutes for today
- [ ] Custom timer durations persist across page navigation via localStorage
- [ ] "Sessions Today" and "Focus Minutes" reflect server-sourced data on mount
- [ ] Completing a timer increments both counters without page refresh
- [ ] No files outside the in-scope list are modified

## STOP conditions

- The code at the listed locations doesn't match the excerpts.
- Plan 001 (timestamp fix) has not been applied and the stats endpoint returns 0 for known events.
- The `api` import pattern in Pomodoro.jsx has changed from `import { api } from '../services/api'`.
- `focus_minutes_logged` is used by other callers (check Soundscapes.jsx — it should use it, that's fine; just don't remove it from there).

## Maintenance notes

- `focus_minutes_logged` events from Soundscapes still flow into the rollup — this is correct. Only the Pomodoro page was double-firing.
- If a new focus-session source is added (e.g., a study timer), it should fire either its own `*_complete` event or `focus_minutes_logged`, not both.
- The localStorage keys are `pomodoro_workTime`, `pomodoro_shortBreakTime`, `pomodoro_longBreakTime` — coordinate with any future settings page.
