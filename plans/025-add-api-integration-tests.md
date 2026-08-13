# Plan 025: Implement Supertest API Integration Test Suite for Server Routes

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving to the next step. If anything in the "STOP conditions" section occurs, stop and report — do not improvise. When done, update the status row for this plan in `plans/README.md`.
>
> **Drift check (run first)**: `git diff --stat eeffb7c..HEAD -- server/package.json server/server.js`
> If any in-scope file changed since this plan was written, compare the "Current state" excerpts against the live code before proceeding; on a mismatch, treat it as a STOP condition.

## Status

- **Priority**: P2
- **Effort**: M
- **Risk**: LOW
- **Depends on**: 018 (RBAC enforcement), 019 (JWT hardening)
- **Category**: tests
- **Planned at**: commit `eeffb7c`, 2026-08-13

## Why this matters

The server currently has 65 unit tests covering underlying calculation logic (`questionEngine`, `stateEngine`, `ema`, `scales`, `profilingQueue`). However, there are zero integration tests testing Express HTTP route handlers (register, login, checkins, goals, journal, admin endpoints). Adding an API integration test suite using Node's native runner and `supertest` ensures HTTP status codes, error payloads, authentication middleware, and RBAC guards behave correctly across API changes.

## Current state

In `server/package.json`:
```json
"scripts": {
  "start": "node server.js",
  "test": "node --test auth.test.js questionEngine.test.js lib/profilingQueue.test.js lib/ema.test.js lib/stateEngine.test.js scales/phq9.test.js scales/gad7.test.js scales/pss.test.js"
}
```

No HTTP endpoint integration test file exists.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Install dev dependency | `npm --prefix server install --save-dev supertest` | exit 0 |
| Run tests | `npm --prefix server test` | exit 0, all unit and integration tests pass |

## Scope

**In scope**:
- `server/package.json`
- `server/routes.test.js` (new integration test file)

**Out of scope**:
- Production database (tests must run against in-memory or isolated test database)

## Steps

### Step 1: Install `supertest` in `server/package.json`

Run `npm --prefix server install --save-dev supertest`.

### Step 2: Create `server/routes.test.js` API integration test file

Create `server/routes.test.js`:
Include integration tests for:
1. `POST /api/auth/register` (success & duplicate email validation)
2. `POST /api/auth/login` (valid & invalid password)
3. `GET /api/goals` (authenticated vs unauthenticated 401 response)
4. `GET /api/admin/crises` (verify non-admin returns 403 Forbidden)

```javascript
const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
// Import Express app setup ...
```

### Step 3: Add `routes.test.js` to `server/package.json` test script

Update `server/package.json` test script:
```json
"test": "node --test auth.test.js questionEngine.test.js lib/profilingQueue.test.js lib/ema.test.js lib/stateEngine.test.js scales/phq9.test.js scales/gad7.test.js scales/pss.test.js routes.test.js"
```

### Step 4: Run test suite

Run `npm --prefix server test`.

**Verify**: `npm --prefix server test` → exit 0, all tests pass.

## Test plan

- Test that running `npm --prefix server test` runs both unit tests and HTTP API integration tests cleanly.

## Done criteria

- [ ] `supertest` installed in `server/package.json`.
- [ ] `routes.test.js` covers authentication, protected resource access, and admin RBAC enforcement.
- [ ] `npm --prefix server test` passes cleanly.
- [ ] `plans/README.md` status updated to DONE.

## STOP conditions

- Ensure tests use an isolated database (e.g. `:memory:` or `DB_PATH=test.db`) so local development `database.db` is not modified.
