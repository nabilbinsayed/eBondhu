# Plan 004: Fix CSS Architecture

**Status:** NOT STARTED
**Priority:** P2 | **Effort:** L | **Risk:** HIGH | **Category:** tech-debt | **Depends on:** none

## Why this matters
The monolithic 90KB CSS file (`src/index.css`) causes specificity wars and "UI massacres". Unpredictable overrides via inline styles make UI maintenance extremely difficult. This is the top priority for UI stability.

## Current State (Findings)
- **DEBT-03 (Monolithic 90KB CSS):**
  - `src/index.css` is 3,331 lines. Contains reset, tokens, typography, layout, component styles, and media queries.
  - Causes specificity wars between components and pages.
- **DEBT-02 (Rampant inline styles):**
  - e.g., `src/pages/Goals.jsx:210`: `style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}`.
  - Conflicting with CSS and splitting source of truth.

## Discovery Commands
| Purpose | Command | Expected on success |
|---------|---------|---------------------|
| Check index.css size | `wc -l src/index.css` | ~3331 lines |
| Find inline styles | `grep -rn "style={{" src/pages/` | Find multiple inline flex layouts |
| Run linter | `npm run lint` | Pass |

## Scope
**In Scope:**
- Auditing and removing unused CSS selectors from `src/index.css`.
- Splitting `src/index.css` into logical domain files: `base.css`, `layout.css`, `components.css`, `pages/*.css`.
- Creating utility classes for common flex patterns.
- Replacing flex inline styles with utility classes.

**Out of Scope:**
- Changing design tokens, colors, or animations.
- Complete rewrite of styles (just reorganize).
- Adding new UI features.

## Git Workflow
- Branch: `advisor/004-fix-css-architecture`
- Base: `main`

## Steps
1. **Audit Dead CSS**
   - **Action:** Grep for class names in JSX files, remove unused rules from `src/index.css`.
   - **Verify:** `npm run build` succeeds.
2. **Split CSS File**
   - **Action:** Create `src/styles/` folder. Extract `base.css` (reset + tokens), `layout.css`, `components.css`, and specific page CSS.
   - **Verify:** `ls src/styles` shows new files.
3. **Import CSS Files**
   - **Action:** Import them in order in `src/main.jsx` (or a new `src/styles/index.css` imported in `main.jsx`).
   - **Verify:** UI renders correctly (no broken layout).
4. **Replace Inline Styles**
   - **Action:** Add utility classes for flex patterns to `layout.css` or `base.css`.
   - **Action:** Replace inline styles in `Goals.jsx`, `Landing.jsx`, etc., with class names.
   - **Verify:** `npm run lint` passes and `npm run build` passes.

## Test Plan
- Run `npm run build` to ensure no syntax errors.
- Visual check of the landing page and goals page to ensure design tokens/layout are preserved.
- Inspect elements to ensure new utility classes are used instead of inline styles.

## Done Criteria
- [ ] Unused CSS removed.
- [ ] `index.css` is split into domain files (`base`, `layout`, `components`, etc.).
- [ ] CSS files imported in correct order.
- [ ] Inline flex layouts replaced by utility classes.
- [ ] Build and Lint pass.

## STOP Conditions
- Splitting CSS causes massive UI breakage that cannot be isolated.
- The UI loses existing design tokens, colors, or animations.
- Step takes longer than expected due to deeply tangled selectors.

## Maintenance Notes
Future component styles should be localized or placed in the designated `components.css`/module file, avoiding global specific overrides.
