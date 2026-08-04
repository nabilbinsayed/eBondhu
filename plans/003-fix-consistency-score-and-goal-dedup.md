# Plan 003: Fix state engine consistency score and goal completion counting

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise.
>
> **Drift check (run first)**: `git diff --stat adf6372..HEAD -- server/lib/stateEngine.js server/jobs/dailyRollup.js`

## Status

- **Priority**: P1
- **Effort**: S
- **Risk**: HIGH — changes wellness scores for all users
- **Depends on**: plans/001-fix-timestamp-format-mismatch.md
- **Category**: bug
- **Planned at**: commit `adf6372`, 2026-08-04

## Why this matters

Two bugs inflate wellness metrics:

1. **Consistency score always 100%**: `clamp01(activeDays)` clamps any value ≥ 1 to 1.0 → 100%. A user active 1 day out of 7 scores 100% consistency, identical to a user active all 7 days. This gets weight 15 in the composite wellness score.
2. **Goal completion count inflated by toggling**: The daily rollup counts all `goal_complete` events by simple `.length`. If a user toggles a task complete → uncomplete → complete, two `goal_complete` events fire for one task. The rollup doesn't deduplicate by goal ID.

## Current state

Excerpt from `server/lib/stateEngine.js:87`:
```js
const consistency = clamp01((bundle.last7 && bundle.last7.activeDays) || 0) * 100;
```

`clamp01` is defined elsewhere in the file as `Math.min(1, Math.max(0, v))`. So `clamp01(1)` = 1, `clamp01(7)` = 1. The result is always 0 or 100.

Excerpt from `server/jobs/dailyRollup.js:20`:
```js
const tasksCompleted = events.filter(e => e.event_type === 'goal_complete').length;
```

No deduplication by goal ID. The `payload_json` for each `goal_complete` event contains `{ id: "<goalId>" }` (verified from `src/pages/Goals.jsx:301`).

**Repo conventions**: Tests in `server/lib/stateEngine.test.js` use `node:test`. The `engagementScore()` function at line 187 shows the correct pattern: `clamp01((last7.tasksCompleted || 0) / 12) * 25` — divide by the cap before clamping.

## Commands you will need

| Purpose | Command | Expected |
|---------|---------|----------|
| Tests   | `npm --prefix server test` | all pass |

## Scope

**In scope**:
- `server/lib/stateEngine.js` — fix consistency score calculation
- `server/lib/stateEngine.test.js` — update test expectations for consistency
- `server/jobs/dailyRollup.js` — deduplicate `goal_complete` events by goal ID

**Out of scope**:
- `src/pages/Goals.jsx` — the client-side toggle logic is fine; it correctly only fires `goal_complete` on `nextStatus === 1`.

## Steps

### Step 1: Fix consistency score in stateEngine.js

Change line 87 from:
```js
const consistency = clamp01((bundle.last7 && bundle.last7.activeDays) || 0) * 100;
```
to:
```js
const consistency = clamp01(((bundle.last7 && bundle.last7.activeDays) || 0) / 7) * 100;
```

This maps: 0 days → 0%, 1 day → 14%, 4 days → 57%, 7 days → 100%.

**Verify**: `npm --prefix server test` — some tests may need updated expectations. Fix them (the test currently asserts `activeDays: 7` → score 100, which will still pass; tests with `activeDays: 1` may need adjustment).

### Step 2: Deduplicate goal_complete events in dailyRollup.js

Change line 20 from:
```js
const tasksCompleted = events.filter(e => e.event_type === 'goal_complete').length;
```
to:
```js
const tasksCompleted = new Set(
  events
    .filter(e => e.event_type === 'goal_complete')
    .map(e => { try { return JSON.parse(e.payload_json || '{}').id; } catch { return e.id; } })
    .filter(Boolean)
).size;
```

This counts unique goal IDs instead of total events.

**Verify**: `npm --prefix server test` → all pass.

## Test plan

- Update `server/lib/stateEngine.test.js` test "inferState scores a high-engagement, healthy user as optimal" to verify that `activeDays: 7` still produces the expected score range.
- Add a test case: `activeDays: 1` should produce consistency score ≈ 14, not 100.
- No new test file needed for the dailyRollup dedup — verify manually or add a unit test for `aggregateForDay` with duplicate events.

## Done criteria

- [ ] `npm --prefix server test` exits 0
- [ ] `consistency` calculation divides by 7 before clamping
- [ ] `tasksCompleted` deduplicates by goal ID
- [ ] No files outside the in-scope list are modified

## STOP conditions

- The consistency line has already been fixed (divides by 7).
- The `clamp01` function signature has changed.
- `stateEngine.test.js` has more than 3 test failures after the consistency fix (unexpected cascade).

## Maintenance notes

- The `activeDays` value comes from `buildBundle()` at line 272 of stateEngine.js. If its counting logic changes, the `/7` divisor may need adjustment.
- The goal dedup assumes `payload_json` contains `{ id: "..." }` — if the event schema changes, update the parser.
