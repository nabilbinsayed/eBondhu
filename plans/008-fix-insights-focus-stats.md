# Plan 008: Fix insights summary focus stats to match rollup logic

> **Executor instructions**: Follow this plan step by step.
>
> **Drift check**: `git diff --stat adf6372..HEAD -- server/routes/insights.js`

## Status

- **Priority**: P2
- **Effort**: S
- **Risk**: LOW
- **Depends on**: plans/002-fix-pomodoro-tracking-and-persistence.md
- **Category**: bug
- **Planned at**: commit `adf6372`, 2026-08-04

## Why this matters

The insights summary endpoint (`GET /api/insights/summary`) calculates focus stats by only counting `pomodoro_complete` events (line 98). But the daily rollup (`dailyRollup.js:24`) also counts `focus_minutes_logged` and `soundscapes_complete` events. This means the Insights page under-reports focus minutes for users who also use Soundscapes, creating a discrepancy between the Insights UI and the state engine.

## Current state

Excerpt from `server/routes/insights.js:53`:
```js
db.all('SELECT * FROM events WHERE user_id = ? AND event_type IN ("meditation_complete", "pomodoro_complete")', [req.user.id]).catch(() => [])
```

Excerpt from `server/routes/insights.js:98-110`:
```js
const focusEvents = (events || []).filter(e => e.event_type === 'pomodoro_complete');
// ...
const focusMinutesThisWeek = recentFocus.reduce((sum, e) => {
  try {
    const payload = JSON.parse(e.payload_json || '{}');
    return sum + (Number(payload.duration_min) || 25);
  } catch {
    return sum + 25;
  }
}, 0);
```

The rollup uses: `Number(p.minutes) || Number(p.duration_min) || (p.duration_secs ? Math.round(p.duration_secs / 60) : 0)`.

## Scope

**In scope**: `server/routes/insights.js`

## Steps

### Step 1: Update the events query to include all focus event types

Change line 53 from:
```js
db.all('SELECT * FROM events WHERE user_id = ? AND event_type IN ("meditation_complete", "pomodoro_complete")', [req.user.id]).catch(() => [])
```
to:
```js
db.all('SELECT * FROM events WHERE user_id = ? AND event_type IN ("meditation_complete", "pomodoro_complete", "focus_minutes_logged", "soundscapes_complete")', [req.user.id]).catch(() => [])
```

### Step 2: Update the focus events filter

Change line 98 from:
```js
const focusEvents = (events || []).filter(e => e.event_type === 'pomodoro_complete');
```
to:
```js
const focusEvents = (events || []).filter(e => e.event_type === 'pomodoro_complete' || e.event_type === 'focus_minutes_logged' || e.event_type === 'soundscapes_complete');
```

### Step 3: Update the minutes parser to match rollup logic

Change the reducer (lines 103-109) to handle all payload shapes:
```js
const focusMinutesThisWeek = recentFocus.reduce((sum, e) => {
  try {
    const p = JSON.parse(e.payload_json || '{}');
    return sum + (Number(p.minutes) || Number(p.duration_min) || (p.duration_secs ? Math.round(p.duration_secs / 60) : 0) || 0);
  } catch {
    return sum + 0;
  }
}, 0);
```

**Note**: Default to `0` instead of `25` — an event without a parseable duration shouldn't assume 25 minutes.

**Verify**: `npm --prefix server test` → all pass.

## Done criteria

- [ ] `npm --prefix server test` exits 0
- [ ] Focus stats in insights summary include Soundscapes and focus_minutes_logged events
- [ ] Minutes parser handles `minutes`, `duration_min`, and `duration_secs` payload fields
- [ ] Only `server/routes/insights.js` modified

## STOP conditions

- The insights query structure has been significantly changed.
- Plan 002 changed the event ontology in a way that contradicts this plan.
