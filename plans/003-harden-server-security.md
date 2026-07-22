# Plan 003: Harden Server Security

**Status:** NOT STARTED
**Priority:** P2 | **Effort:** M | **Risk:** MED | **Category:** security | **Depends on:** 001

## Why this matters
The server currently exposes vulnerable endpoints without adequate protection. Fixing these ensures stability and prevents common attack vectors such as brute force and XSS via unvalidated inputs.

## Current State (Findings)
- **SECURITY-05 (CORS allows all origins):**
  - `server/server.js:29`: `app.use(cors());` allows all origins.
- **SECURITY-06 (No rate limiting):**
  - No rate limiting middleware exists anywhere (e.g. `server/server.js:63`). Auth endpoints are exposed to brute force attacks.
- **SERVER-02 (Missing request body validation):**
  - Endpoints like `POST /api/assessments` take raw bodies and convert to JSON without structural validation (`server/server.js:204`).

## Discovery Commands
| Purpose | Command | Expected on success |
|---------|---------|---------------------|
| Check CORS setup | `grep -rn "cors" server/server.js` | Locate cors usage |
| Check for express-rate-limit | `cat server/package.json` | Missing express-rate-limit |
| Find body validation | `grep -rn "req.body" server/server.js` | Locate raw body usage |

## Scope
**In Scope:**
- Configuring CORS to allow only `http://localhost:5173` and the production domain.
- Adding and configuring `express-rate-limit` for API routes (stricter for auth routes).
- Implementing a lightweight validation helper for request bodies.

**Out of Scope:**
- Database migration or schema changes.
- Complex Zod migrations if a lightweight helper suffices.
- Frontend modifications.

## Git Workflow
- Branch: `advisor/003-harden-server-security`
- Base: `main`

## Steps
1. **Configure CORS**
   - **Action:** Update `server/server.js` to restrict CORS to `http://localhost:5173` and production.
   - **Verify:** `grep "cors(" server/server.js` shows restricted options.
2. **Implement Rate Limiting**
   - **Action:** `npm install express-rate-limit` in `server/`.
   - **Action:** Add general and strict (for auth) rate limiters in `server/server.js`.
   - **Verify:** `npm run build` or start server to ensure no crashes.
3. **Add Body Validation**
   - **Action:** Create a lightweight validation helper or install a tiny validator.
   - **Action:** Apply to `POST /api/assessments` and other mutation endpoints.
   - **Verify:** `cd server && node --test questionEngine.test.js lib/profilingQueue.test.js lib/ema.test.js lib/stateEngine.test.js scales/phq9.test.js scales/gad7.test.js scales/pss.test.js`

## Test Plan
- Start the server and client locally.
- Test login/auth to ensure CORS works.
- Hit auth endpoint repeatedly to trigger rate limit (429 Too Many Requests).
- Send malformed JSON to `POST /api/assessments` to test validation helper returns 400.

## Done Criteria
- [ ] CORS is restricted.
- [ ] `express-rate-limit` is installed and applied.
- [ ] Request bodies are validated on main mutation endpoints.
- [ ] Server tests pass.

## STOP Conditions
- Server fails to start due to rate-limit import issues.
- Cannot agree on validation format (if helper is too complex, use simpler check).
- Tests fail and cannot be fixed within 15 minutes.

## Maintenance Notes
Monitor the rate limits in production to ensure legitimate users aren't blocked.
