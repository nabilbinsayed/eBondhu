# Plan 005: Split server.js Monolith into Route Modules

**Priority:** P2 | **Effort:** M | **Risk:** LOW | **Category:** tech-debt | **Depends on:** 001

## Why this matters
The `server/server.js` file is currently a god-file with 1,156 lines, containing all Express routes, middleware, and business logic. It has become hard to maintain, navigate, and test. Splitting it into smaller, logically cohesive route modules will improve code organization, simplify parallel development, and make unit testing easier.

## Current state
`server/server.js` contains everything grouped by comments:
```javascript
// Lines 44-56
function authenticateToken(req, res, next) { /* ... */ }

// Lines 58-153: AUTHENTICATION ENDPOINTS (auth, google, developer, /me)
// ...
// Lines 155-181: USER SETTINGS ENDPOINTS
// ...
// Lines 1137-1156
async function startServer() { /* ... */ }
```
`getDatabaseConnection` from `./db` is repeatedly called in each handler. The `authenticateToken` is embedded here.

## Verification Commands
| Purpose | Command | Expected on success |
|---------|---------|---------------------|
| Lint | `npm run lint` | exit 0 |
| Build | `npm run build` | exit 0, no errors |
| Server tests | `cd server && node --test questionEngine.test.js lib/profilingQueue.test.js lib/ema.test.js lib/stateEngine.test.js scales/phq9.test.js scales/gad7.test.js scales/pss.test.js` | all pass |

## Scope
**In scope:**
- Extracting `authenticateToken` and `requireAdmin` (from Plan 001) into `server/middleware/auth.js`.
- Creating a `server/routes/` directory.
- Extracting the 15 logical sections of endpoints into their own `server/routes/*.js` modules.
- Refactoring `server/server.js` to mount these route modules and start the server.

**Out of scope:**
- Changing the actual request/response shapes or business logic (pure refactoring).
- Adding new routes or changing DB schemas.

## Git Workflow
- Branch: `advisor/005-split-server-monolith`
- Commit: `refactor(server): split monolith server.js into route modules`

## Implementation Steps

### Step 1: Create Auth Middleware
1. Create `server/middleware/auth.js`.
2. Move `authenticateToken` from `server.js` to this file.
3. Import or move `requireAdmin` (from Plan 001) to this file.
4. Export them.
**Verify:** `npm run lint`

### Step 2: Create Route Modules
1. Create `server/routes/` directory.
2. For each section in `server.js`, create a new file in `routes/` (e.g., `auth.js`, `user.js`, `assessments.js`, `goals.js`, `journals.js`, `gratitude.js`, `profile.js`, `checkins.js`, `insights.js`, `telemetry.js`, `profiling.js`, `ema.js`, `scales.js`, `wellness.js`, `admin.js`).
3. In each file, setup the router: `const router = require('express').Router();`, import necessary helpers and middleware, and move the corresponding endpoints from `server.js`.
4. Replace `app.get/post/etc` with `router.get/post/etc`.
5. Export `router`.
**Verify:** `npm run lint`

### Step 3: Slim down server.js
1. Remove all extracted routes and middleware from `server/server.js`.
2. Import the route modules.
3. Use them with `app.use('/api/auth', authRoutes)`, `app.use('/api/users', userRoutes)`, etc.
4. Ensure imports and server startup logic remain intact. Target line count < 80.
**Verify:** `cd server && node --test` (Make sure it still starts up and tests pass)

## Test Plan
- Run the full server test suite to ensure no routes were broken during extraction.
- Manually test a couple of critical endpoints (e.g., login, create assessment) if possible.

## Definition of Done
- [ ] `authenticateToken` moved to `middleware/auth.js`.
- [ ] 15 route files created and populated.
- [ ] `server/server.js` updated to import and use the routers.
- [ ] `server.js` is under 80 lines.
- [ ] Tests and lint pass.

## STOP Conditions
- If a route relies on local state within `server.js` that makes extraction difficult, STOP and re-evaluate.
- If dependencies cannot be satisfied cleanly within the new route files without circular dependency issues.

## Maintenance Notes
- Future routes must be added to the appropriate module in `server/routes/` or a new module, rather than `server.js`.
