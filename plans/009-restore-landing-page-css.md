# Plan 009: Implement Missing Landing Page CSS

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md` — unless a reviewer dispatched you and told you they
> maintain the index.
>
> **Drift check (run first)**: `git diff --stat 93b9185..HEAD -- src/pages/Landing.jsx src/styles/pages.css`
> If any in-scope file changed since this plan was written, compare the
> "Current state" excerpts against the live code before proceeding; on a
> mismatch, treat it as a STOP condition.

## Status

- **Priority**: P1
- **Effort**: M
- **Risk**: LOW
- **Depends on**: none
- **Category**: bug
- **Planned at**: commit `93b9185`, 2026-07-23

## Why this matters

The `Landing.jsx` page is currently heavily botched because it uses numerous CSS classes (`landing-layout`, `landing-navbar`, `feature-card`, `assessment-band`, etc.) that simply do not exist anywhere in the CSS stylesheets. This results in raw HTML elements rendering without layout, glass effects, or proper typography. Implementing these missing styles is critical for a usable first impression.

## Current state

- `src/pages/Landing.jsx` — Uses multiple undefined CSS classes.
- `src/styles/pages.css` — Missing the styles for the Landing page.
- `src/styles/base.css` — Contains the design tokens (colors like `var(--primary-500)`, `var(--bg-deep)`, fonts, and transitions) that should be used to style the Landing page.

## Commands you will need

| Purpose   | Command                  | Expected on success |
|-----------|--------------------------|---------------------|
| Install   | `npm install`            | exit 0              |
| Build     | `npm run build`          | exit 0              |
| Lint      | `npm run lint`           | exit 0              |

## Scope

**In scope**:
- `src/styles/pages.css` (or you can create a new `src/styles/landing.css` and import it in `index.css`)
- Minor class name corrections in `src/pages/Landing.jsx` if necessary.

**Out of scope**:
- Changing the overall color scheme or design tokens in `base.css`.
- Editing other pages.

## Git workflow

- Branch: `advisor/009-restore-landing-css`
- Commit per step or per logical unit; message style: `fix(ui): implement missing landing page styles`

## Steps

### Step 1: Implement Landing Layout & Navbar CSS
Add styles for `.landing-layout`, `.landing-navbar`, `.nav-brand`, and `.nav-brand-text` to `src/styles/pages.css`. Ensure it uses the variables from `base.css` like `var(--bg-deep)` and `var(--nav-height)`.

**Verify**: `npm run build` → builds successfully.

### Step 2: Implement Hero Section & Preview Card CSS
Add styles for `.landing-hero`, `.hero-eyebrow`, `.landing-hero-title`, `.hero-value-props`, `.value-prop`, and the entire `.hero-preview` structure (`.hero-preview-window`, `.preview-card`, etc.). The preview window should have a glassmorphic look using `var(--glass-heavy)` or similar tokens.

**Verify**: `npm run build` → builds successfully.

### Step 3: Implement Features Grid CSS
Add styles for `.features-grid`, `.feature-card`, and `.feature-icon-wrapper`. `feature-card` should use grid/flex layout and a glass effect on hover.

**Verify**: `npm run build` → builds successfully.

### Step 4: Implement Assessment & CTA CSS
Add styles for `.assessment-band`, `.assessment-shell`, `.scale-options`, `.cta-banner`.

**Verify**: `npm run lint` → passes with no new errors.

## Test plan

- Visual check of `http://localhost:5173/` (Landing page) to ensure the navbar, hero section, features grid, and assessment block render beautifully and match a modern glassmorphic dark theme.
- Verification: `npm run lint` and `npm run build` pass.

## Done criteria

- [ ] Missing classes from `Landing.jsx` are fully defined in CSS.
- [ ] UI looks polished and utilizes the design tokens from `base.css`.
- [ ] `npm run lint` and `npm run build` exit 0.
- [ ] `plans/README.md` status row updated.

## STOP conditions

- If you find that the CSS already exists in a file not listed in the scope, STOP and report.
