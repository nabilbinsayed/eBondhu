# Plan 007: Server hardening (misc)

**Status:** TODO
**Priority:** P3
**Effort:** S
**Risk:** MED
**Category:** bug/security
**Depends on:** none

## Why this matters
- The check-then-act race in journal upsert can cause duplicate journals or failed inserts during concurrent requests.
- Lack of graceful database shutdown can lead to database corruption or locked files when the server restarts or crashes.
- The `MentalStateContext` refresh race can lead to stale data overriding fresh data if a fast request completes after a slower, later request.

## Current state
**SERVER-01 — Check-then-act race in journal upsert:**
`server/server.js:342-356`
Journal POST uses:
```javascript
const existing = await db.get(`SELECT id FROM journals WHERE id = ? AND user_id = ?`, [req.body.id, req.user.id]);
// ... followed by UPDATE or INSERT
```

**SERVER-04 — No graceful DB shutdown:**
`server/db.js:5-14`
```javascript
let db = null;
async function getDatabaseConnection() {
  if (db) return db;
  db = await open({...});
}
```
No SIGTERM/INT handlers in `server/server.js`.

**BUG-06 — MentalStateContext refresh race:**
`src/context/MentalStateContext.jsx:41`
`refresh` uses `Promise.allSettled` then sets state with no sequence tracking.

## Commands
| Purpose | Command | Expected on success |
|---------|---------|---------------------|
| Lint | `npm run lint` | exit 0 |
| Build | `npm run build` | exit 0, no errors |
| Server tests | `cd server && node --test questionEngine.test.js lib/profilingQueue.test.js lib/ema.test.js lib/stateEngine.test.js scales/phq9.test.js scales/gad7.test.js scales/pss.test.js` | all pass |

## Scope
### In Scope
- Change `POST /api/journals` in `server/server.js` to use `INSERT ... ON CONFLICT DO UPDATE`.
- Add SIGINT/SIGTERM handlers in `server/server.js` to call `db.close()`.
- Export a way to close the DB from `server/db.js`.
- Add sequence tracking to `refresh` in `src/context/MentalStateContext.jsx`.

### Out of Scope
- Adding connection pooling to SQLite.
- Completely rewriting the mental state context.
- Migrating to a different database.

## Git workflow
1. Create branch `advisor/007-server-hardening-misc` from `master` (or main).
2. Commit changes.
3. Push branch and open PR or merge.

## Steps
1. **Add `closeDatabase` to `server/db.js`**
   - Export a new function `closeDatabase` that checks `if (db)` and calls `await db.close()`.
   - Verify: `npm run lint`

2. **Add graceful shutdown to `server/server.js`**
   - Around line 1138-1155 (server startup), add handlers for `SIGINT` and `SIGTERM`.
   - The handlers should call `closeDatabase()` and then `process.exit(0)`.
   - Verify: Start the server, hit CTRL-C, see it shut down cleanly.

3. **Fix journal upsert race condition in `server/server.js`**
   - Modify the POST `/api/journals` endpoint (lines 342-356).
   - Replace the SELECT + UPDATE/INSERT logic with a single `INSERT INTO journals ... ON CONFLICT(id, user_id) DO UPDATE SET ...` (or whatever the primary key allows).
   - Verify: Server tests still pass.

4. **Fix race condition in `src/context/MentalStateContext.jsx`**
   - Add a `useRef` for tracking sequence, e.g., `const fetchIdRef = useRef(0);`.
   - Inside the `refresh` function, increment the sequence: `const seq = ++fetchIdRef.current;`.
   - After `Promise.allSettled`, check `if (seq !== fetchIdRef.current) return;` before updating state.
   - Verify: `npm run build`

## Test plan
- Verify server starts and stops gracefully.
- Manually test journal saving in the client.
- Navigate quickly between tabs to trigger multiple `MentalStateContext` refresh calls and ensure no stale data appears.

## Done criteria
- [ ] DB connection is gracefully closed on SIGINT/SIGTERM.
- [ ] Journal upsert uses atomic SQLite query.
- [ ] MentalStateContext correctly ignores out-of-order responses.

## STOP conditions
- If SQLite `ON CONFLICT` syntax does not work due to schema constraints (e.g., lack of unique constraint on `id, user_id`). If `id` is just primary key, use `ON CONFLICT(id) DO UPDATE SET ... WHERE user_id = EXCLUDED.user_id`.

## Maintenance notes
- Keep track of any new contexts that fetch asynchronously and apply the same sequence tracking pattern.
