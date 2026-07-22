# Plan 006: Add Pagination and Fix N+1 Query in Insights

**Priority:** P2 | **Effort:** M | **Risk:** MED | **Category:** perf | **Depends on:** none

## Why this matters
Fetching entire tables without bounds (missing pagination) degrades performance and consumes excessive memory on both server and client as data grows. Specifically, list endpoints for assessments, journals, gratitude, and goals suffer from this. In addition, an N+1 query issue exists in the daily insights backfill loop, significantly slowing down requests when multiple missing days are computed sequentially.

## Current state
**Missing Pagination (PERF-01):**
```javascript
// server/server.js:191-194 (or server/routes/assessments.js)
app.get('/api/assessments', authenticateToken, async (req, res) => {
  const db = await getDatabaseConnection();
  const rows = await db.all('SELECT * FROM assessments WHERE user_id = ? ORDER BY date DESC', req.user.id);
  res.json(rows);
});
```
Similar pattern for `/api/journals`, `/api/gratitude`, `/api/goals`.

**N+1 Query in Insights Backfill (PERF-02):**
```javascript
// server/server.js:1055-1064 (or server/routes/insights.js)
while (cursor <= end) {
  // computeDailyRecord likely hits the DB for each loop iteration
  await computeDailyRecord(db, req.user.id, key);
  // ...
}
```

## Verification Commands
| Purpose | Command | Expected on success |
|---------|---------|---------------------|
| Lint | `npm run lint` | exit 0 |
| Build | `npm run build` | exit 0, no errors |
| Server tests | `cd server && node --test questionEngine.test.js lib/profilingQueue.test.js lib/ema.test.js lib/stateEngine.test.js scales/phq9.test.js scales/gad7.test.js scales/pss.test.js` | all pass |

## Scope
**In scope:**
- Adding `?limit=N&offset=M` to list endpoints (assessments, journals, gratitude, goals).
- Returning paginated wrapper: `{ data, total, limit, offset }`.
- Modifying `computeDailyRecord` or the loop around it to batch-fetch events and compute in-memory, eliminating the N+1 problem.

**Out of scope:**
- Modifying client-side code (unless trivial and strictly necessary to keep the app working with the new payload shape).
- Adding cursor-based pagination (sticking to limit/offset for now).

## Git Workflow
- Branch: `advisor/006-add-pagination-fix-n-plus-1`
- Commit: `perf(server): add pagination to list endpoints and fix n+1 in insights`

## Implementation Steps

### Step 1: Implement Pagination for List Endpoints
1. In the relevant route handlers (assessments, journals, gratitude, goals), parse `limit` (default 50) and `offset` (default 0) from `req.query`.
2. Add a `COUNT(*)` query to get the total number of records for that user.
3. Update the `SELECT` query to include `LIMIT ? OFFSET ?`.
4. Wrap the response: `res.json({ data: rows, total, limit, offset })`.
**Verify:** `npm run lint`

### Step 2: Fix N+1 Query in Insights Backfill
1. Locate the `while (cursor <= end)` loop in the insights route.
2. Analyze `computeDailyRecord` in `server/jobs/dailyRollup.js` to see what DB queries it makes.
3. Write a new function `computeDailyRecordsBatch` (or similar) that fetches all required events/data for the date range `[start, end]` in a single query.
4. Compute the records in-memory grouped by day.
5. Replace the loop in the route with a single call to the batch function, followed by a bulk insert/update.
**Verify:** `npm run lint` and `cd server && node --test`

## Test Plan
- Make an API request to `/api/assessments?limit=2&offset=1` and verify the shape `{ data: [...], total, limit, offset }` and correctness of data.
- Trigger the insights backfill for a user with several missing days. Verify that it executes much faster (check server logs/queries) and yields the correct daily rollups.

## Definition of Done
- [ ] Pagination implemented on `/api/assessments`, `/api/journals`, `/api/gratitude`, `/api/goals`.
- [ ] Endpoints return `{ data, total, limit, offset }`.
- [ ] N+1 query loop replaced with a batched DB fetch and in-memory computation.
- [ ] Lint and tests pass.

## STOP Conditions
- If the batch computation for insights requires excessive memory (OOM risk) for very large date ranges, reconsider the batch size limit (e.g., max 30 days per batch).
- If client code relies heavily on the flat array response and breaking it causes widespread UI issues, flag it for cross-repo coordination.

## Maintenance Notes
- Any future list endpoints must implement pagination by default.
- Avoid placing DB queries inside loops.
