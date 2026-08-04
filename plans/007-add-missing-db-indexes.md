# Plan 007: Add missing database indexes on user_id columns

> **Executor instructions**: Follow this plan step by step.
>
> **Drift check**: `git diff --stat adf6372..HEAD -- server/db.js`

## Status

- **Priority**: P2
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: perf
- **Planned at**: commit `adf6372`, 2026-08-04

## Why this matters

The `goals`, `journals`, `gratitude`, `daily_checkins`, `events`, `journal_entries`, and `assessments` tables are all queried with `WHERE user_id = ?` on every page load, but none have indexes on `user_id`. As the database grows, these become full table scans.

## Current state

`server/db.js` — the `initTables()` function creates tables but adds no indexes (except the implicit ones on PRIMARY KEY and UNIQUE columns).

## Scope

**In scope**: `server/db.js` — add index creation statements at the end of `initTables()`.

## Steps

### Step 1: Add indexes to initTables()

At the end of the `initTables()` function in `server/db.js`, before the closing `}`, add:

```js
// Performance indexes on user_id for frequently queried tables
await dbConnection.exec(`
  CREATE INDEX IF NOT EXISTS idx_goals_user ON goals(user_id);
  CREATE INDEX IF NOT EXISTS idx_journals_user ON journals(user_id);
  CREATE INDEX IF NOT EXISTS idx_gratitude_user ON gratitude(user_id);
  CREATE INDEX IF NOT EXISTS idx_journal_entries_user ON journal_entries(user_id);
  CREATE INDEX IF NOT EXISTS idx_assessments_user ON assessments(user_id);
  CREATE INDEX IF NOT EXISTS idx_daily_checkins_user ON daily_checkins(user_id);
  CREATE INDEX IF NOT EXISTS idx_events_user_type ON events(user_id, event_type);
  CREATE INDEX IF NOT EXISTS idx_events_user_ts ON events(user_id, server_ts);
  CREATE INDEX IF NOT EXISTS idx_breathing_sessions_user ON breathing_sessions(user_id);
`);
```

**Verify**: `npm --prefix server test` → all pass. Start server — no errors.

## Done criteria

- [ ] `npm --prefix server test` exits 0
- [ ] Server starts without errors
- [ ] `CREATE INDEX IF NOT EXISTS` statements added for all user-queried tables
- [ ] Only `server/db.js` modified

## STOP conditions

- Indexes already exist in `db.js`.
- The database file is locked or read-only.
