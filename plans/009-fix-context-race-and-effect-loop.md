# Plan 009: Fix MentalStateContext race condition and Pomodoro effect loop

> **Executor instructions**: Follow this plan step by step.
>
> **Drift check**: `git diff --stat adf6372..HEAD -- src/context/MentalStateContext.jsx src/pages/Pomodoro.jsx`

## Status

- **Priority**: P2
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: bug
- **Planned at**: commit `adf6372`, 2026-08-04

## Why this matters

Two frontend logic issues:

1. **MentalStateContext race**: The `refresh()` function replaces state on completion. Rapid `window.focus` events can fire multiple concurrent fetches, and an older response resolving after a newer one overwrites fresh data with stale data.
2. **Pomodoro double-fetch on mount**: `fetchGoals` depends on `selectedGoalId`. On mount, `fetchGoals` runs, sets `selectedGoalId` → recreates `fetchGoals` → triggers the effect again → duplicate API call.

## Scope

**In scope**:
- `src/context/MentalStateContext.jsx` — add AbortController to `refresh()`
- `src/pages/Pomodoro.jsx` — fix `fetchGoals` dependency loop

## Steps

### Step 1: Add AbortController to MentalStateContext refresh

In `MentalStateContext.jsx`, add a ref to track the current abort controller:

```jsx
const abortRef = useRef(null);
```

In the `refresh` function, abort any in-flight request and create a new controller:

```jsx
const refresh = useCallback(async () => {
  if (abortRef.current) abortRef.current.abort();
  const controller = new AbortController();
  abortRef.current = controller;
  
  try {
    setState(prev => ({ ...prev, loading: true }));
    // ... existing fetch logic ...
    if (!controller.signal.aborted) {
      setState({ loading: false, /* ... */ });
    }
  } catch (err) {
    if (!controller.signal.aborted) {
      setState(prev => ({ ...prev, loading: false, error: err }));
    }
  }
}, [/* existing deps */]);
```

**Verify**: No visible behavior change, but rapid tab-switching won't cause data flickering.

### Step 2: Fix Pomodoro fetchGoals dependency loop

In `src/pages/Pomodoro.jsx`, remove `selectedGoalId` from the `useCallback` dependency array of `fetchGoals`. Use the functional form of `setSelectedGoalId` to avoid reading the current value:

```jsx
const fetchGoals = useCallback(async () => {
    try {
      const data = await api.get('/api/goals');
      const daily = (Array.isArray(data) ? data : []).filter(g => g.type === 'daily' && !g.completed);
      setDailyTasks(daily);
      if (urlGoalId && daily.some(g => g.id === urlGoalId)) {
        setSelectedGoalId(urlGoalId);
      } else if (daily.length > 0) {
        setSelectedGoalId(prev => prev || daily[0].id);
      }
    } catch (err) {
      console.warn('Could not load daily tasks:', err);
    }
  }, [urlGoalId]);
```

Key change: `setSelectedGoalId(prev => prev || daily[0].id)` — only sets default if no goal was previously selected, without reading `selectedGoalId` in the callback scope.

**Verify**: Check Network tab on Pomodoro page load — only ONE request to `/api/goals`, not two.

## Done criteria

- [ ] MentalStateContext aborts stale requests
- [ ] Pomodoro page makes exactly one `/api/goals` request on mount
- [ ] No files outside in-scope are modified

## STOP conditions

- MentalStateContext has been significantly refactored.
- The `api` service doesn't support AbortController signals (check `src/services/api.js`; if it doesn't pass signals to fetch, the AbortController won't actually cancel the request — still set it up for the state guard, but note the limitation).
