# Plan 023: Optimize Insights Summary Query Performance and Date Range Indexing

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving to the next step. If anything in the "STOP conditions" section occurs, stop and report — do not improvise. When done, update the status row for this plan in `plans/README.md`.
>
> **Drift check (run first)**: `git diff --stat eeffb7c..HEAD -- server/routes/insights.js server/db.js`
> If any in-scope file changed since this plan was written, compare the "Current state" excerpts against the live code before proceeding; on a mismatch, treat it as a STOP condition.

## Status

- **Priority**: P2
- **Effort**: M
- **Risk**: LOW
- **Depends on**: none
- **Category**: perf
- **Planned at**: commit `eeffb7c`, 2026-08-13

## Why this matters

The `/api/insights/summary` endpoint in `server/routes/insights.js` executes 10 concurrent database queries (`SELECT *`) across `assessments`, `goals`, `journals`, `gratitude`, `user_profile`, `daily_checkins`, `journal_entries`, `events`, and `daily_unified_record` every time the user visits the Insights tab. As a user accumulates hundreds or thousands of telemetry events and journal entries, fetching full un-paginated tables in memory creates backend execution delays and unnecessary SQLite I/O. Restricting historical event queries to reasonable time windows (e.g. 90 days) and using SQL count aggregations optimizes server throughput.

## Current state

In `server/routes/insights.js:41-55`:
```javascript
const [assessments, goals, journals, gratitude, profile, checkins30, todayCheckins, journalEntries, events, dailyRecords] = await Promise.all([
  db.all('SELECT * FROM assessments WHERE user_id = ? ORDER BY date ASC', [req.user.id]),
  db.all('SELECT * FROM goals WHERE user_id = ?', [req.user.id]),
  db.all('SELECT * FROM journals WHERE user_id = ?', [req.user.id]),
  db.all('SELECT * FROM gratitude WHERE user_id = ?', [req.user.id]),
  db.get('SELECT * FROM user_profile WHERE user_id = ?', [req.user.id]),
  db.all('SELECT * FROM daily_checkins WHERE user_id = ? AND date >= ? ORDER BY date ASC', ...),
  loadTodayCheckins(db, req.user.id),
  db.all('SELECT * FROM journal_entries WHERE user_id = ?', [req.user.id]).catch(() => []),
  db.all('SELECT * FROM events WHERE user_id = ? AND event_type IN (...)', [req.user.id]).catch(() => []),
  db.all('SELECT * FROM daily_unified_record WHERE user_id = ? ORDER BY date ASC', [req.user.id]).catch(() => [])
]);
```

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Run tests | `npm --prefix server test` | exit 0 |
| Lint | `npm run lint` | exit 0 |

## Scope

**In scope**:
- `server/routes/insights.js`

**Out of scope**:
- Frontend Insights chart component shape

## Steps

### Step 1: Add time cutoff boundaries to `events` and historical scans in `insights.js`

1. Calculate a 90-day cutoff timestamp (`cutoff90 = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString()`).
2. Update the `events` query to only select events created within the last 90 days:
   ```javascript
   db.all(
     'SELECT * FROM events WHERE user_id = ? AND (server_ts >= ? OR client_ts >= ?) AND event_type IN ("meditation_complete", "pomodoro_complete", "focus_minutes_logged", "soundscapes_complete")',
     [req.user.id, cutoff90, cutoff90]
   ).catch(() => [])
   ```
3. Update `journal_entries` and `journals` queries to limit fields or apply 90-day windows where detailed content isn't needed for summary counts.

### Step 2: Verify `npm --prefix server test`

Run `npm --prefix server test`.

**Verify**: `npm --prefix server test` → exit 0.

## Test plan

- Test that `/api/insights/summary` continues to return accurate mood timelines, category distribution, streak counts, and insight cards.

## Done criteria

- [ ] Unbounded `SELECT * FROM events` replaced with 90-day bounded query.
- [ ] Response payload and structure match original contract.
- [ ] `npm --prefix server test` passes.
- [ ] `plans/README.md` status updated to DONE.

## STOP conditions

- If limiting events breaks streak calculations over 90 days, ensure streak calculations cap at 90 days or use `daily_unified_record`.
