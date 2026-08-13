# Plan 021: Fix Dashboard Check-In Metrics, Invalid CSS Properties, and Fallback Routing

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving to the next step. If anything in the "STOP conditions" section occurs, stop and report — do not improvise. When done, update the status row for this plan in `plans/README.md`.
>
> **Drift check (run first)**: `git diff --stat eeffb7c..HEAD -- src/pages/Dashboard.jsx src/pages/Journal.jsx src/App.jsx`
> If any in-scope file changed since this plan was written, compare the "Current state" excerpts against the live code before proceeding; on a mismatch, treat it as a STOP condition.

## Status

- **Priority**: P1
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: bug / usability
- **Planned at**: commit `eeffb7c`, 2026-08-13

## Why this matters

1. `Dashboard.jsx` calculates `tasksCompletedToday` by filtering `assessments` (mental mood logs) instead of daily micro-checkins or completed tasks, displaying inaccurate numbers in the "Check-ins today" metric card.
2. In `Dashboard.jsx:529`, navigation to `#/goals` uses raw `window.location.hash = '#/goals'`, bypassing React Router's `useNavigate()` hook.
3. In `Journal.jsx:428, 446`, invalid inline CSS properties (`textStyle: 'inherit'`, `textBounding: 'ellipsis'`) break standard text truncation formatting on past journal entries.
4. In `App.jsx:83`, the catch-all route `<Route path="*" element={<Navigate to="/" replace />} />` redirects authenticated users to the Landing page when hitting unmapped paths, breaking UX.

## Current state

In `src/pages/Dashboard.jsx:248-251`:
```javascript
const tasksCompletedToday = useMemo(() => {
  const todayStr = new Date().toDateString();
  return assessments.filter(a => new Date(a.date).toDateString() === todayStr).length;
}, [assessments]);
```

In `src/pages/Dashboard.jsx:529`:
```javascript
onClick={() => (window.location.hash = '#/goals')}
```

In `src/pages/Journal.jsx:428, 446`:
```javascript
style={{ width: '100%', textStyle: 'inherit', textAlign: 'left', background: 'none', border: 'none' }}
// and
textBounding: 'ellipsis'
```

In `src/App.jsx:83`:
```javascript
<Route path="*" element={<Navigate to="/" replace />} />
```

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Build | `npx vite build` | exit 0 |
| Lint | `npm run lint` | exit 0 |

## Scope

**In scope**:
- `src/pages/Dashboard.jsx`
- `src/pages/Journal.jsx`
- `src/App.jsx`

**Out of scope**:
- Other page component logic

## Steps

### Step 1: Fix `Dashboard.jsx` check-in counter and replace `window.location.hash` with `useNavigate`

1. Import `useNavigate` from `react-router-dom` in `Dashboard.jsx`:
   ```javascript
   import { useNavigate } from 'react-router-dom';
   ```
2. Initialize `const navigate = useNavigate();` inside `Dashboard`.
3. Replace `onClick={() => (window.location.hash = '#/goals')}` with `onClick={() => navigate('/goals')}`.
4. Update `tasksCompletedToday` (or rename to `checkinsCompletedToday`) by querying `/api/checkins/next` or `mental.history` checkin counts so it accurately reflects today's checkins.

### Step 2: Fix invalid CSS properties in `Journal.jsx`

In `src/pages/Journal.jsx`:
1. Line 428: Remove `textStyle: 'inherit'`.
2. Line 446: Change `textBounding: 'ellipsis'` to `textOverflow: 'ellipsis'`.

### Step 3: Implement smart catch-all routing in `App.jsx`

In `src/App.jsx`:
Create a `NotFoundRedirect` component that checks auth status:

```javascript
function NotFoundRedirect() {
  const { user } = useAuth();
  return <Navigate to={user ? "/dashboard" : "/"} replace />;
}
```

Update route:
```javascript
<Route path="*" element={<NotFoundRedirect />} />
```

**Verify**: `npx vite build` → exit 0.

## Test plan

- Test clicking "Add a goal" in Dashboard uses React Router navigation.
- Test journal sidebar text truncation renders cleanly without style warnings.
- Test accessing invalid URL (e.g. `/#/unknown-page`) while logged in redirects to `/dashboard`.

## Done criteria

- [ ] All invalid CSS properties removed from `Journal.jsx`.
- [ ] React Router `useNavigate()` used for Dashboard button actions.
- [ ] Catch-all route gracefully handles logged-in vs guest users.
- [ ] `npx vite build` exits 0.
- [ ] `plans/README.md` status updated to DONE.

## STOP conditions

- None.
