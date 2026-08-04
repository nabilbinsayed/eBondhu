# Plan 004: Add missing pomodoro-increment API route and auto-completion

> **Executor instructions**: Follow this plan step by step.
>
> **Drift check (run first)**: `git diff --stat adf6372..HEAD -- server/routes/goals.js src/pages/Pomodoro.jsx`

## Status

- **Priority**: P1
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: bug
- **Planned at**: commit `adf6372`, 2026-08-04

## Why this matters

`Pomodoro.jsx:101` calls `api.post('/api/goals/${selectedGoalId}/pomodoro-increment', {})` but the server has NO `POST /api/goals/:id/pomodoro-increment` route — only a `PUT /api/goals/:id` that supports `increment_pomodoro_done` in the body. The POST silently 404s, the client swallows the error with `console.warn`, and **goal pomodoro progress is never actually saved to the database**.

## Current state

Excerpt from `src/pages/Pomodoro.jsx:99-106`:
```jsx
if (selectedGoalId) {
  api.post(`/api/goals/${selectedGoalId}/pomodoro-increment`, {}).then(() => {
    setDailyTasks(prev => prev.map(t => t.id === selectedGoalId ? {
      ...t,
      pomodoro_sessions_done: (t.pomodoro_sessions_done || 0) + 1
    } : t));
  }).catch(err => console.warn('Pomodoro increment failed:', err));
}
```

Excerpt from `server/routes/goals.js:63-91` — the PUT route supports `increment_pomodoro_done`:
```js
router.put('/api/goals/:id', authenticateToken, async (req, res) => {
  const { completed, title, due_date, remind_at, pomodoro_sessions_target, pomodoro_sessions_done, increment_pomodoro_done } = req.body;
  // ...
  if (increment_pomodoro_done) {
    newPomodoroDone = (goal.pomodoro_sessions_done || 0) + (Number(increment_pomodoro_done) || 1);
  }
```

## Scope

**In scope**:
- `src/pages/Pomodoro.jsx` — fix the API call to use PUT with `increment_pomodoro_done: 1`

**Out of scope**:
- `server/routes/goals.js` — the PUT route already works; no server changes needed.

## Steps

### Step 1: Fix the API call in Pomodoro.jsx

Change lines 101-106 from:
```jsx
api.post(`/api/goals/${selectedGoalId}/pomodoro-increment`, {}).then(() => {
```
to:
```jsx
api.put(`/api/goals/${selectedGoalId}`, { increment_pomodoro_done: 1 }).then(() => {
```

**Verify**: Complete a pomodoro with a goal selected. Check the server response in the Network tab — should return 200 with updated `pomodoro_sessions_done`. Verify in the DB: `node -e "..." ` query goals table for the updated count.

## Done criteria

- [ ] No 404 errors in the console when completing a pomodoro with a goal selected
- [ ] `pomodoro_sessions_done` increments in the `goals` table after completion
- [ ] The goal selector badge updates to reflect the new count
- [ ] No files outside in-scope are modified

## STOP conditions

- The `api.put` function doesn't exist or has a different signature than `api.post`.
- The `PUT /api/goals/:id` route no longer supports `increment_pomodoro_done`.

## Maintenance notes

- The PUT route uses a read-modify-write pattern that has a race condition under concurrent requests. For a university project with single-user sessions, this is acceptable. If multi-device usage is added, switch to an atomic SQL increment (`SET pomodoro_sessions_done = pomodoro_sessions_done + 1`).
