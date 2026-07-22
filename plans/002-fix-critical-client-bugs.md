# Plan 002: Fix Critical Client Bugs

| Priority | Effort | Risk | Category | Depends on |
|---|---|---|---|---|
| P1 | M | MED | bug | none |

## Why this matters
Several client-side bugs are severely impacting core application functionality. Crisis logging failures are being silently swallowed, preventing critical safety events from being recorded. A memory/effect leak in the Journal view can trigger state updates on unmounted components. Meditation progress tracking is desynced due to incorrect state dependency logic. Data loading errors present as empty states rather than actionable error messages.

## Current state
- **BUG-01**: `src/pages/Dashboard.jsx:170`, `src/pages/Journal.jsx:88`, `src/hooks/usePostCoreAction.js:63` have empty `catch { }` blocks when posting to `/api/crisis`.
- **BUG-02**: `src/pages/Journal.jsx:101` sets `debounceRef.current = setTimeout(...)` but has no cleanup function on component unmount.
- **BUG-03**: `src/pages/Meditation.jsx:82, 104, 108` tracks `phraseElapsed` as a local `let` inside a `useEffect`, which resets to 0 on re-renders, causing desync with the cumulative `target` time.
- **BUG-04**: `src/pages/Goals.jsx:39-43` and `src/pages/Dashboard.jsx:128-130` catch errors but do not expose them to the UI, showing empty lists instead.

## Verification Commands
| Purpose | Command | Expected on success |
|---------|---------|---------------------|
| Lint | `npm run lint` | exit 0 |
| Build | `npm run build` | exit 0, no errors |
| Server tests | `cd server && node --test questionEngine.test.js lib/profilingQueue.test.js lib/ema.test.js lib/stateEngine.test.js scales/phq9.test.js scales/gad7.test.js scales/pss.test.js` | all pass |

## Scope
- **In scope**: Adding proper error logging for crisis calls, adding debounce cleanup in Journal, fixing meditation timer math, adding UI error states for Goals and Dashboard tasks.
- **Out of scope**: Rewriting the entire Journal or Meditation components, implementing a global error boundary or generalized retry mechanism.

## Git Workflow
- Branch: `advisor/002-fix-critical-client-bugs`
- Commits should be logical per bug fixed.

## Steps

### Step 1: Fix silent crisis error swallowing
- Action: Add meaningful error logging to crisis API calls.
- Files: `src/pages/Dashboard.jsx`, `src/pages/Journal.jsx`, `src/hooks/usePostCoreAction.js`
- Lines: ~170 (Dashboard), ~88 (Journal), ~63 (Hook)
- Code to modify: Replace empty `.catch(() => {})` with:
  ```javascript
  .catch(err => {
      console.error('Failed to log crisis:', err);
  })
  ```
- Verify command: `npm run lint` -> exit 0.

### Step 2: Fix Journal debounce timer leak
- Action: Add a `useEffect` to clean up the timeout on unmount.
- File: `src/pages/Journal.jsx`
- Code to modify:
  ```javascript
  useEffect(() => {
    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, []);
  ```
- Verify command: `npm run lint` -> exit 0.

### Step 3: Fix Meditation phrase desync
- Action: Calculate elapsed time deterministically based on `totalSeconds` and `timeLeft`.
- File: `src/pages/Meditation.jsx`
- Lines: ~82, 104, 108
- Code to modify:
  - Remove `let phraseElapsed = 0;` and its increment inside the interval.
  - Calculate `const elapsedTotal = totalSeconds - timeLeft;`
  - Use `elapsedTotal` to determine which phrase should be active based on cumulative targets, instead of the local counter.
- Verify command: `npm run lint` -> exit 0.

### Step 4: Add UI error states for Goals
- Action: Introduce error state and render an error banner with a retry button instead of an empty list when loading fails.
- File: `src/pages/Goals.jsx`
- Lines: ~39-43
- Code to modify:
  - Add `const [error, setError] = useState(null);`
  - In catch block: `setError(err);`
  - In UI render, early return or render if error: 
    ```jsx
    if (error) {
        return <div className="error-banner">Failed to load goals. <button onClick={fetchGoals}>Retry</button></div>;
    }
    ```
- Verify command: `npm run lint` -> exit 0.

### Step 5: Add UI error states for Dashboard Tasks
- Action: Introduce error state for tasks on the dashboard.
- File: `src/pages/Dashboard.jsx`
- Lines: ~128-130
- Code to modify: Follow similar pattern as Step 4 for `fetchTasks` error handling.
- Verify command: `npm run lint` -> exit 0.

## Test Plan
- [ ] Verify crisis API failures log to console instead of silently failing.
- [ ] Mount and unmount the Journal component while typing to ensure no memory leak warnings.
- [ ] Pause and resume a meditation session and verify phrases remain correctly synced.
- [ ] Block the network for `/api/goals` and `/api/tasks` and verify the retry banners appear.

## Done Criteria
- [ ] All four bugs are patched per the scope.
- [ ] Code passes lint and builds successfully.

## Stop Conditions
- [ ] Changes to meditation logic break the existing state management for `timeLeft`.
- [ ] Cannot cleanly implement retry mechanism without larger refactoring.

## Maintenance Notes
- Consider implementing a global Error Boundary or a toast notification system for better user feedback on API failures in the future.
