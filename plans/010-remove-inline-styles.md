# Plan 010: Refactor Inline Styles to CSS Classes

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md` — unless a reviewer dispatched you and told you they
> maintain the index.
>
> **Drift check (run first)**: `git diff --stat 93b9185..HEAD -- src/pages/Goals.jsx src/pages/Journal.jsx src/pages/Onboarding.jsx`
> If any in-scope file changed since this plan was written, compare the
> "Current state" excerpts against the live code before proceeding; on a
> mismatch, treat it as a STOP condition.

## Status

- **Priority**: P2
- **Effort**: M
- **Risk**: MED
- **Depends on**: none
- **Category**: tech-debt
- **Planned at**: commit `93b9185`, 2026-07-23

## Why this matters

Across the application (most notably in `Goals.jsx`, `Journal.jsx`, and `Onboarding.jsx`), layout and styling are heavily hardcoded using inline `style={{...}}` props. This prevents CSS media queries from applying, breaking the UI on mobile devices, and makes maintaining a consistent design system nearly impossible. Moving these styles to proper CSS classes will restore responsiveness.

## Current state

- `src/pages/Goals.jsx` — Uses ~50+ inline styles for grid layouts, flex containers, padding, and font sizes.
- `src/pages/Journal.jsx` and `src/pages/Onboarding.jsx` — Heavy inline styling.
- `src/components/WeeklySync.jsx` — Extensive inline layout styling.

## Commands you will need

| Purpose   | Command                  | Expected on success |
|-----------|--------------------------|---------------------|
| Build     | `npm run build`          | exit 0              |
| Lint      | `npm run lint`           | exit 0              |

## Scope

**In scope**:
- Extracting inline `style={{}}` from JSX files in `src/pages/` and `src/components/`.
- Adding the corresponding utility or component classes to `src/styles/layout.css` or `src/styles/pages.css`.

**Out of scope**:
- Truly dynamic inline styles that depend on React state (e.g., dynamic chart bar heights `height: \`${value}%\`` or dynamic progress bars). These *must* remain inline.

## Git workflow

- Branch: `advisor/010-refactor-inline-styles`
- Commit per step or per logical unit; message style: `refactor(ui): extract inline styles to css in <component>`

## Steps

### Step 1: Clean Goals.jsx
Identify all static inline styles in `src/pages/Goals.jsx` (e.g., `display: 'grid'`, `padding: '1.5rem'`). Extract them into descriptive class names in `pages.css` (e.g., `.goals-grid`, `.goal-card-content`) and replace the inline `style` prop with `className`.

**Verify**: `npm run build` → succeeds.

### Step 2: Clean Journal & Onboarding
Repeat the extraction process for `Journal.jsx` and `Onboarding.jsx`. Create appropriate classes.

**Verify**: `npm run build` → succeeds.

### Step 3: Clean WeeklySync & Remaining Components
Extract static inline styles from `WeeklySync.jsx` and other minor offenders. Leave dynamic styles (like progress bar widths) alone.

**Verify**: `npm run lint` → passes.

## Test plan

- Visually verify that the affected pages (`/goals`, `/journal`, `/onboarding`) render exactly the same as before on desktop, but now properly respond to media queries (or at least can be targeted by them).

## Done criteria

- [ ] `grep -r "style={{" src/` only returns legitimate dynamic style instances (e.g., widths, heights dependent on variables).
- [ ] All extracted classes are present in the CSS files.
- [ ] `npm run lint` and `npm run build` exit 0.
- [ ] `plans/README.md` status row updated.

## STOP conditions

- If extracting a style completely breaks a complex dynamic animation or layout, revert that specific style and report it.
