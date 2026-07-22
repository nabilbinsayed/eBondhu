# Plan 008: Integration test baseline

**Status:** TODO
**Priority:** P3
**Effort:** L
**Risk:** HIGH
**Category:** tests
**Depends on:** 005 (easier to test modular routes)

## Why this matters
The server currently only has unit tests for pure functions. There are no integration tests for API endpoints, authentication flows, or database interactions. This creates a high risk of regressions during refactoring.

## Current state
- Server tests exist ONLY for pure functions: `questionEngine.test.js`, `lib/stateEngine.test.js`, `lib/ema.test.js`, `lib/profilingQueue.test.js`, `scales/pss.test.js`, `scales/phq9.test.js`, `scales/gad7.test.js`
- Test command uses Node's built-in test runner.
- Zero tests for HTTP endpoints.

## Commands
| Purpose | Command | Expected on success |
|---------|---------|---------------------|
| Server tests | `cd server && node --test questionEngine.test.js lib/profilingQueue.test.js lib/ema.test.js lib/stateEngine.test.js scales/phq9.test.js scales/gad7.test.js scales/pss.test.js test/*.test.js` | all pass |
| Lint | `npm run lint` | exit 0 |

## Scope
### In Scope
- Setup `supertest` for Express endpoint testing.
- Create an in-memory SQLite setup for testing.
- Write tests for auth, goals, and journal endpoints.
- Update `package.json` test script.

### Out of Scope
- Migrating existing pure function tests to a different framework.
- Testing all endpoints (focus on auth, goals, journals).
- Writing client-side tests.

## Git workflow
1. Create branch `advisor/008-integration-test-baseline` from `master`.
2. Commit changes.
3. Push branch and open PR or merge.

## Steps
1. **Install supertest**
   - Run `npm install -D supertest` inside `server/`.
   - Verify: `npm ls supertest`

2. **Create test setup file `server/test/setup.js`**
   - Create a module that opens an in-memory SQLite database (`:memory:`).
   - Run schema creation scripts to initialize the tables.
   - Initialize the Express app with this test database (export app for tests).
   
3. **Create `server/test/auth.test.js`**
   - Use `const { describe, it } = require('node:test'); const assert = require('node:assert');`
   - Import `supertest` and the test app.
   - Write tests for:
     - Register
     - Login
     - Developer login
     - Google OAuth mock
     - `/me` endpoint
   
4. **Create `server/test/goals.test.js`**
   - Write tests for CRUD operations on goals.
   - Ensure tests verify auth requirements.
   
5. **Create `server/test/journals.test.js`**
   - Write tests for create, update, list journals endpoints.

6. **Update package.json test script**
   - Modify `server/package.json` test script to include the new test files.
   - Example command string in test script: `node --test questionEngine.test.js lib/profilingQueue.test.js lib/ema.test.js lib/stateEngine.test.js scales/phq9.test.js scales/gad7.test.js scales/pss.test.js test/*.test.js`

## Test plan
- Run the new test script and ensure all tests, including new integration tests, pass.

## Done criteria
- [ ] `supertest` is installed.
- [ ] In-memory SQLite DB is used for testing.
- [ ] Auth, Goals, and Journals have basic integration tests.
- [ ] Tests run successfully with `node --test`.

## STOP conditions
- Ensure route modularization (Plan 005) is completed first, otherwise exporting the express app for testing without starting the server from a monolithic `server.js` might be too complex or hacky.

## Maintenance notes
- Future endpoints should include integration tests using this setup.
