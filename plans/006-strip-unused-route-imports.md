# Plan 006: Strip unused imports from all server route files

> **Executor instructions**: Follow this plan step by step.
>
> **Drift check (run first)**: `git diff --stat adf6372..HEAD -- server/routes/`

## Status

- **Priority**: P2
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: tech-debt
- **Planned at**: commit `adf6372`, 2026-08-04

## Why this matters

Every route file in `server/routes/` has a copy-pasted import block of ~20 lines importing modules it never uses (jwt, OAuth2Client, adapter, questionEngine, computeInsightCards, telemetry, profilingQueue, ema, stateEngine, dailyRollup, phq9, gad7, pss, renderCsvExport, buildExportRows, scales, recordEvent, computeDailyRecord, rollupAllUsers, scheduleNightly, authenticateToken, requireAdmin, JWT_SECRET, googleClient). Most files use only 2-3 of these. This wastes startup memory, obscures actual dependencies, and makes it hard to understand what each route actually needs.

Verified by automated scan: 15 of 17 route files have 10+ unused imports each.

## Current state

Example — `server/routes/goals.js` imports block (lines 1-24):
```js
const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const { OAuth2Client } = require('google-auth-library');
const { getDatabaseConnection } = require('../db');
const adapter = require('../db/adapter');
const questionEngine = require('../questionEngine');
const { computeInsightCards } = require('../insightTemplates');
const telemetry = require('../lib/telemetry');
const profilingQueue = require('../lib/profilingQueue');
const ema = require('../lib/ema');
const stateEngine = require('../lib/stateEngine');
const dailyRollup = require('../jobs/dailyRollup');
const phq9 = require('../scales/phq9');
const gad7 = require('../scales/gad7');
const pss = require('../scales/pss');
const { renderCsvExport, buildExportRows } = require('../lib/exportRows');
const scales = require('../scales');
const { recordEvent } = telemetry;
const { computeDailyRecord, rollupAllUsers, scheduleNightly } = dailyRollup;
const { authenticateToken, requireAdmin } = require('../middleware/auth');

const JWT_SECRET = process.env.JWT_SECRET || 'ebondhu-secret-key-for-university-project';
const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
```

`goals.js` only uses: `express`, `getDatabaseConnection`, `authenticateToken`.

## Scope

**In scope**: All 17 files in `server/routes/`.

**Out of scope**: Nothing else.

## Steps

### Step 1: For each route file, remove unused imports

Process each file individually. For each file:
1. Read the entire file
2. Identify which imports are actually used in the body (below the import block)
3. Remove unused `require` lines and unused destructured variables
4. Remove unused `const JWT_SECRET` and `const googleClient` lines if those variables aren't used

Here is the verified list of what each file ACTUALLY uses (keep only these):

| File | Keep |
|------|------|
| `admin.js` | express, getDatabaseConnection, authenticateToken |
| `assessments.js` | express, getDatabaseConnection, authenticateToken |
| `auth.js` | express, jwt, OAuth2Client, getDatabaseConnection, telemetry/recordEvent, ema, dailyRollup, authenticateToken, JWT_SECRET, googleClient |
| `breathingSessions.js` | express, getDatabaseConnection, authenticateToken |
| `checkins.js` | express, getDatabaseConnection, questionEngine, telemetry/recordEvent, ema, authenticateToken |
| `ema.js` | express, getDatabaseConnection, adapter, telemetry/recordEvent, ema, authenticateToken |
| `goals.js` | express, getDatabaseConnection, authenticateToken |
| `gratitude.js` | express, getDatabaseConnection, telemetry/recordEvent, authenticateToken |
| `insights.js` | express, getDatabaseConnection, adapter, computeInsightCards, telemetry/recordEvent, ema, dailyRollup/computeDailyRecord, renderCsvExport/buildExportRows, scales, authenticateToken |
| `journalEntries.js` | express, getDatabaseConnection, authenticateToken |
| `journals.js` | express, getDatabaseConnection, telemetry/recordEvent, authenticateToken |
| `profile.js` | express, getDatabaseConnection, authenticateToken |
| `profiling.js` | express, getDatabaseConnection, adapter, telemetry/recordEvent, profilingQueue, dailyRollup/computeDailyRecord, authenticateToken |
| `scales.js` | express, getDatabaseConnection, adapter, telemetry/recordEvent, dailyRollup/computeDailyRecord, scales, authenticateToken |
| `telemetry.js` | express, getDatabaseConnection, adapter, telemetry/recordEvent, authenticateToken |
| `user.js` | express, getDatabaseConnection, authenticateToken |
| `wellness.js` | express, getDatabaseConnection, adapter, telemetry/recordEvent, ema, stateEngine, dailyRollup/computeDailyRecord, scales, authenticateToken |

**IMPORTANT**: Verify each file before editing. The table above was generated from code analysis — confirm by searching for each variable name in the file body before removing its import.

**Verify after each file**: `npm --prefix server test` → all pass. If a test fails, you removed something still in use — add it back.

### Step 2: Final verification

After all files are cleaned:

```
npm --prefix server test
```

All 63 tests pass. Then start the server:

```
npm --prefix server start
```

Server should start without any `Cannot find module` or `X is not defined` errors.

## Done criteria

- [ ] `npm --prefix server test` exits 0
- [ ] Server starts without errors
- [ ] No route file imports modules it doesn't use
- [ ] No files outside `server/routes/` are modified

## STOP conditions

- A route file has been significantly refactored since this plan was written.
- Removing an import causes a runtime error that isn't obvious to fix.

## Maintenance notes

- Going forward, only import what each route file needs. Don't copy-paste the full block from another route.
- Consider extracting the common pattern (`express`, `router`, `getDatabaseConnection`, `authenticateToken`) into a shared setup if more routes are added.
