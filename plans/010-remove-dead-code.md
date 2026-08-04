# Plan 010: Remove dead code — unused pages and duplicate logic

> **Executor instructions**: Follow this plan step by step.
>
> **Drift check**: `git diff --stat adf6372..HEAD -- src/pages/OnboardingTour.jsx src/pages/Gratitude.jsx`

## Status

- **Priority**: P3
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: tech-debt
- **Planned at**: commit `adf6372`, 2026-08-04

## Why this matters

Two page components are exported but never imported or routed in `App.jsx`, adding dead weight:

1. `src/pages/OnboardingTour.jsx` — 183 lines. Exported but never imported anywhere in the codebase. Not in any route.
2. `src/pages/Gratitude.jsx` — The `/gratitude` route redirects to `/journal`. The standalone Gratitude page is not rendered. However, gratitude functionality lives inside the Journal page. The Gratitude.jsx page is dead code.

## Scope

**In scope**:
- `src/pages/OnboardingTour.jsx` — delete
- `src/pages/Gratitude.jsx` — delete (only if verified not imported anywhere)

**Out of scope**: Everything else.

## Steps

### Step 1: Verify OnboardingTour is not imported

```
grep -rn "OnboardingTour" src/ --include="*.jsx" --include="*.js"
```

Expected: only hits inside `OnboardingTour.jsx` itself. If it's imported elsewhere, STOP.

### Step 2: Delete OnboardingTour.jsx

```
rm src/pages/OnboardingTour.jsx
```

### Step 3: Verify Gratitude.jsx is not imported

```
grep -rn "from.*Gratitude" src/ --include="*.jsx" --include="*.js"
```

Expected: no hits (the `/gratitude` route in App.jsx uses `Navigate`, not the component). If it IS imported, STOP.

### Step 4: Delete Gratitude.jsx

```
rm src/pages/Gratitude.jsx
```

**Verify**: `npm run build` → no build errors referencing deleted files.

## Done criteria

- [ ] `OnboardingTour.jsx` deleted
- [ ] `Gratitude.jsx` deleted (if confirmed unused)
- [ ] `npm run build` succeeds
- [ ] No other files reference the deleted components

## STOP conditions

- Either file is imported somewhere unexpected.
- Deleting a file causes build errors.
