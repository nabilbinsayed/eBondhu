# Plan 019: Harden JWT Authentication, Production Credentials, and Developer Login Scoping

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving to the next step. If anything in the "STOP conditions" section occurs, stop and report — do not improvise. When done, update the status row for this plan in `plans/README.md`.
>
> **Drift check (run first)**: `git diff --stat eeffb7c..HEAD -- server/routes/auth.js server/middleware/auth.js`
> If any in-scope file changed since this plan was written, compare the "Current state" excerpts against the live code before proceeding; on a mismatch, treat it as a STOP condition.

## Status

- **Priority**: P0
- **Effort**: S
- **Risk**: MED
- **Depends on**: none
- **Category**: security
- **Planned at**: commit `eeffb7c`, 2026-08-13

## Why this matters

Currently, `server/routes/auth.js` and `server/middleware/auth.js` fall back to a hardcoded string (`ebondhu-secret-key-for-university-project`) if `process.env.JWT_SECRET` is unset. In production, using a default fallback secret allows attackers to forge valid JWT tokens. Additionally, `/api/auth/developer` allows any caller to log in as any user or email without password authentication, with no check on `NODE_ENV`. In a real-world product, developer bypass endpoints must be disabled in production environments.

## Current state

In `server/routes/auth.js:24`:
```javascript
const JWT_SECRET = process.env.JWT_SECRET || 'ebondhu-secret-key-for-university-project';
```

In `server/routes/auth.js:166-191`:
```javascript
router.post('/api/auth/developer', async (req, res) => {
  const { name, email } = req.body;
  // ... creates token for devId without password or environment check ...
});
```

In `server/middleware/auth.js:2`:
```javascript
const JWT_SECRET = process.env.JWT_SECRET || 'ebondhu-secret-key-for-university-project';
```

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Run tests | `npm --prefix server test` | exit 0 |
| Lint | `npm run lint` | exit 0 |

## Scope

**In scope**:
- `server/routes/auth.js`
- `server/middleware/auth.js`
- `server/server.js`

**Out of scope**:
- Password hashing logic (`hashPassword`/`verifyPassword` already use standard salt+pbkdf2)
- Client-side login flow structure

## Steps

### Step 1: Ensure JWT Secret environment enforcement in production

In `server/routes/auth.js` and `server/middleware/auth.js`:
Create a centralized auth configuration helper or check `NODE_ENV`:

```javascript
const IS_PROD = process.env.NODE_ENV === 'production';
const JWT_SECRET = process.env.JWT_SECRET || (!IS_PROD ? 'ebondhu-secret-key-for-university-project' : null);

if (IS_PROD && !process.env.JWT_SECRET) {
  console.error('CRITICAL SECURITY ERROR: JWT_SECRET environment variable must be set in production mode.');
  process.exit(1);
}
```

### Step 2: Restrict Developer Login route to non-production environments

In `server/routes/auth.js`:
Update `/api/auth/developer`:

```javascript
router.post('/api/auth/developer', async (req, res) => {
  if (process.env.NODE_ENV === 'production' && !process.env.ALLOW_DEV_LOGIN) {
    return res.status(403).json({ error: 'Developer login is disabled in production' });
  }

  const { name, email } = req.body;
  if (!name || !email) {
    return res.status(400).json({ error: 'Name and email are required for developer sign-in' });
  }
  // ... existing logic ...
});
```

### Step 3: Verify existing tests and add environment check test

Run `npm --prefix server test` to verify no existing tests break.

**Verify**: `npm --prefix server test` → exit 0.

## Test plan

- Test that calling `/api/auth/developer` when `NODE_ENV=production` returns `403 Forbidden`.
- Test that standard registration and login with email/password work as expected.
- Test that server refuses to start in production if `JWT_SECRET` is missing.

## Done criteria

- [ ] Developer login endpoint returns 403 when `NODE_ENV=production`.
- [ ] Server validates `JWT_SECRET` in production mode.
- [ ] `npm --prefix server test` passes.
- [ ] `plans/README.md` status updated to DONE.

## STOP conditions

- If automated test runner runs with `NODE_ENV=production`, ensure test env overrides `JWT_SECRET` so tests don't crash.
