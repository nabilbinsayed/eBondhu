# Plan 018: Enforce Role-Based Access Control (RBAC) on Admin API Endpoints

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving to the next step. If anything in the "STOP conditions" section occurs, stop and report — do not improvise. When done, update the status row for this plan in `plans/README.md`.
>
> **Drift check (run first)**: `git diff --stat eeffb7c..HEAD -- server/middleware/auth.js server/routes/`
> If any in-scope file changed since this plan was written, compare the "Current state" excerpts against the live code before proceeding; on a mismatch, treat it as a STOP condition.

## Status

- **Priority**: P0
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: security
- **Planned at**: commit `eeffb7c`, 2026-08-13

## Why this matters

Currently, sensitive admin endpoints (`/api/admin/crises`, `/api/admin/wellness-states`, and `/api/admin/rollup`) allow any authenticated user to access them without checking whether the user is an administrator. The `requireAdmin` middleware in `server/middleware/auth.js` is a dummy function that passes every request. Any registered user can query `/api/admin/crises` and retrieve crisis logs across all users, exposing user names and crisis context data. Enforcing strict RBAC on admin endpoints prevents data leakage and unauthorized operations in production.

## Current state

In `server/middleware/auth.js`:
```javascript
function requireAdmin(req, res, next) {
  // If we had admin roles, check them here. For now just pass.
  next();
}
```

In `server/routes/insights.js`:
```javascript
router.get('/api/admin/crises', authenticateToken, async (req, res) => { ... });
router.get('/api/admin/wellness-states', authenticateToken, async (req, res) => { ... });
```
Note: Neither endpoint currently includes `requireAdmin` in its middleware chain.

In `server/routes/admin.js`:
```javascript
router.post('/api/admin/rollup', authenticateToken, async (req, res) => { ... });
```

The database schema (`server/db.js:36`) includes an `is_admin INTEGER DEFAULT 0` column on the `users` table.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Run tests | `npm --prefix server test` | exit 0, all 65+ tests pass |
| Lint | `npm run lint` | exit 0, no errors |

## Scope

**In scope**:
- `server/middleware/auth.js`
- `server/routes/insights.js`
- `server/routes/admin.js`
- `server/routes/telemetry.js`
- `server/auth.test.js` (or new test file for middleware)

**Out of scope**:
- Non-admin routes (`/api/auth/*`, `/api/assessments`, etc.)
- Database schema changes (the `is_admin` column already exists in `users` table)

## Steps

### Step 1: Implement `requireAdmin` check in `server/middleware/auth.js`

Update `requireAdmin` in `server/middleware/auth.js` to query the database or check `req.user.is_admin`. To avoid an extra DB lookup on every request, `authenticateToken` can attach `is_admin` to `req.user` if included in the JWT payload, or `requireAdmin` can perform an explicit lookup:

```javascript
const { getDatabaseConnection } = require('../db');

async function requireAdmin(req, res, next) {
  if (!req.user || !req.user.id) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  try {
    const db = await getDatabaseConnection();
    const user = await db.get('SELECT is_admin FROM users WHERE id = ?', [req.user.id]);
    if (!user || !user.is_admin) {
      return res.status(403).json({ error: 'Forbidden: Admin access required' });
    }
    next();
  } catch (err) {
    console.error('Error verifying admin status:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
}
```

**Verify**: `npm --prefix server test` → pass.

### Step 2: Protect all `/api/admin/*` endpoints in `insights.js`, `admin.js`, and `telemetry.js`

1. In `server/routes/insights.js`:
   Update `/api/admin/crises` and `/api/admin/wellness-states` route handlers to use `[authenticateToken, requireAdmin]`:
   ```javascript
   router.get('/api/admin/crises', authenticateToken, requireAdmin, async (req, res) => { ... });
   router.get('/api/admin/wellness-states', authenticateToken, requireAdmin, async (req, res) => { ... });
   ```

2. In `server/routes/admin.js`:
   Update `/api/admin/rollup` route handler to use `[authenticateToken, requireAdmin]`:
   ```javascript
   router.post('/api/admin/rollup', authenticateToken, requireAdmin, async (req, res) => { ... });
   ```

3. In `server/routes/telemetry.js`:
   Update `/api/events/stats` route handler to use `[authenticateToken, requireAdmin]`:
   ```javascript
   router.get('/api/events/stats', authenticateToken, requireAdmin, async (req, res) => { ... });
   ```

**Verify**: `npm --prefix server test` → pass.

### Step 3: Add unit test for `requireAdmin` middleware

Add a unit test in `server/auth.test.js` that verifies `requireAdmin` returns 403 when `is_admin` is 0, and calls `next()` when `is_admin` is 1.

**Verify**: `npm --prefix server test` → all tests pass.

## Test plan

- Test that non-admin users receive `403 Forbidden` when accessing `/api/admin/crises`, `/api/admin/wellness-states`, `/api/admin/rollup`, and `/api/events/stats`.
- Test that admin users (users with `is_admin = 1`) successfully pass `requireAdmin`.

## Done criteria

- [ ] `npm --prefix server test` exits 0 with all tests passing.
- [ ] Non-admin JWT tokens attempting to access `/api/admin/*` endpoints receive a `403 Forbidden` response.
- [ ] No un-protected admin routes exist in `server/routes/`.
- [ ] `plans/README.md` status updated to DONE.

## STOP conditions

- If an existing client workflow relies on `/api/admin/crises` without admin privileges, STOP and report.

## Maintenance notes

- When seeding demo users in development, set `is_admin = 1` on dedicated admin test accounts.
