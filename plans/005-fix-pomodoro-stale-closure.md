# Plan 005: Fix stale closure in Pomodoro timer effect

> **Executor instructions**: Follow this plan step by step.
>
> **Drift check (run first)**: `git diff --stat adf6372..HEAD -- src/pages/Pomodoro.jsx`

## Status

- **Priority**: P1
- **Effort**: S
- **Risk**: MED
- **Depends on**: none
- **Category**: bug
- **Planned at**: commit `adf6372`, 2026-08-04

## Why this matters

The `useEffect` that runs the timer interval (line 123) has `[isActive]` as its only dependency. The interval callback calls `handleTimerComplete()` and `playCompletionSound()` — both defined outside the effect and referencing state variables (`mode`, `workTime`, `selectedGoalId`). If the user changes the selected goal or adjusts work duration while the timer is running, the completion handler will use the stale values from when the timer started, potentially logging the session to the wrong goal or with the wrong duration.

## Current state

Excerpt from `src/pages/Pomodoro.jsx:119-142`:
```jsx
useEffect(() => {
    resetTimer();
  }, [mode, workTime, shortBreakTime, longBreakTime]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (isActive) {
      timerRef.current = setInterval(() => {
        setTimeLeft(prev => {
          if (prev <= 1) {
            clearInterval(timerRef.current);
            setIsActive(false);
            playCompletionSound();
            handleTimerComplete();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      clearInterval(timerRef.current);
    }
    return () => clearInterval(timerRef.current);
  }, [isActive]); // eslint-disable-line react-hooks/exhaustive-deps
```

## Scope

**In scope**:
- `src/pages/Pomodoro.jsx` — fix the stale closure

**Out of scope**:
- Server-side code

## Steps

### Step 1: Use refs to always hold the latest callback

Add a ref that always points to the latest `handleTimerComplete`:

```jsx
const handleTimerCompleteRef = useRef(handleTimerComplete);
useEffect(() => {
  handleTimerCompleteRef.current = handleTimerComplete;
});
```

Do the same for `playCompletionSound`:

```jsx
const playCompletionSoundRef = useRef(playCompletionSound);
useEffect(() => {
  playCompletionSoundRef.current = playCompletionSound;
});
```

### Step 2: Update the timer effect to use refs

Change the interval callback to call through the refs:

```jsx
useEffect(() => {
    if (isActive) {
      timerRef.current = setInterval(() => {
        setTimeLeft(prev => {
          if (prev <= 1) {
            clearInterval(timerRef.current);
            setIsActive(false);
            playCompletionSoundRef.current();
            handleTimerCompleteRef.current();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      clearInterval(timerRef.current);
    }
    return () => clearInterval(timerRef.current);
  }, [isActive]);
```

**Verify**: Start a 1-minute timer, then immediately switch the selected goal. When the timer completes, check the Network tab — the event payload should contain the NEW goal ID, not the old one.

## Done criteria

- [ ] `handleTimerCompleteRef` and `playCompletionSoundRef` exist
- [ ] The timer interval calls through the refs, not direct function references
- [ ] Changing `selectedGoalId` or `workTime` mid-timer correctly affects the completion handler
- [ ] No files outside in-scope are modified

## STOP conditions

- The timer effect has already been refactored to use a different pattern (e.g., `useInterval` hook).
- React version has changed away from 19 and ref patterns differ.

## Maintenance notes

- This is the standard "latest callback ref" pattern in React. If a `useInterval` hook is added in the future, it should encapsulate this pattern.
- The `eslint-disable-line react-hooks/exhaustive-deps` comments can remain — the ref pattern is intentionally decoupled from the dependency array.
