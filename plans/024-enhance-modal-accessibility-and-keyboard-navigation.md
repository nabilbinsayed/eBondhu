# Plan 024: Enhance Modal Accessibility, Keyboard Traps, and Screen Reader Semantics

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving to the next step. If anything in the "STOP conditions" section occurs, stop and report — do not improvise. When done, update the status row for this plan in `plans/README.md`.
>
> **Drift check (run first)**: `git diff --stat eeffb7c..HEAD -- src/components/CrisisModal.jsx src/components/DailyCheckin.jsx src/pages/Dashboard.jsx`
> If any in-scope file changed since this plan was written, compare the "Current state" excerpts against the live code before proceeding; on a mismatch, treat it as a STOP condition.

## Status

- **Priority**: P2
- **Effort**: M
- **Risk**: LOW
- **Depends on**: none
- **Category**: ux / accessibility
- **Planned at**: commit `eeffb7c`, 2026-08-13

## Why this matters

Accessibility (a11y) and keyboard navigation are critical standards for real-world health and wellbeing applications. Modal overlays (`CrisisModal.jsx`, `DailyCheckin.jsx`, and the quick-mood check-in in `Dashboard.jsx`) currently lack focus trapping (focus escaping behind the modal overlay), screen reader `aria-modal="true"` tags on background overlays, or standard focus restoration on close. Implementing accessible focus management ensures that users relying on keyboard navigation or screen readers can seamlessly access emergency crisis support and daily check-ins.

## Current state

In `src/components/CrisisModal.jsx`:
Modal opens without trapping focus or locking scroll on `document.body`.

In `src/pages/Dashboard.jsx:542`:
```jsx
<div 
  className="modal-overlay" 
  onClick={() => setQuickMoodOpen(false)}
  role="button"
  tabIndex={-1}
  aria-label="Close mood check-in"
>
```
Using `role="button"` on a container div holding interactive children causes accessibility warnings.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Build | `npx vite build` | exit 0 |
| Lint | `npm run lint` | exit 0 |

## Scope

**In scope**:
- `src/components/CrisisModal.jsx`
- `src/components/DailyCheckin.jsx`
- `src/pages/Dashboard.jsx`

**Out of scope**:
- Non-modal page layouts

## Steps

### Step 1: Fix `modal-overlay` semantic tags in `Dashboard.jsx`

In `src/pages/Dashboard.jsx`:
Replace `<div className="modal-overlay" onClick={...} role="button" tabIndex={-1}>` with:
```jsx
<div 
  className="modal-overlay" 
  onClick={() => setQuickMoodOpen(false)}
  aria-hidden="true"
>
  <div
    className="glass-card modal-card"
    onClick={(e) => e.stopPropagation()}
    role="dialog"
    aria-modal="true"
    aria-labelledby="quick-checkin-title"
  >
```

### Step 2: Implement focus trap and body scroll lock in `CrisisModal.jsx`

In `src/components/CrisisModal.jsx`:
1. Add `useEffect` to lock body scroll (`document.body.style.overflow = 'hidden'`) when modal is open and restore on unmount.
2. Focus the primary call-helpline button or close button automatically when opened.
3. Attach `Escape` key listener to dismiss modal (unless critical).

### Step 3: Run build and lint verification

Run `npm run lint` and `npx vite build`.

**Verify**: `npm run lint` and `npx vite build` → exit 0.

## Test plan

- Test opening `CrisisModal` with keyboard: focus moves inside modal, pressing `Tab` cycles within modal buttons, pressing `Escape` closes modal, body scrolling is disabled while open.

## Done criteria

- [ ] All modal overlays pass ESLint accessibility rules without invalid `role="button"` on container divs.
- [ ] Keyboard focus trapped inside `CrisisModal`.
- [ ] `npx vite build` passes cleanly.
- [ ] `plans/README.md` status updated to DONE.

## STOP conditions

- None.
