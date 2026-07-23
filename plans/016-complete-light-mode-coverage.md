# Plan 016: Complete Light Mode CSS coverage for Dashboard cards, forms, and modals

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md`.
>
> **Drift check (run first)**: `git diff --stat 38ffafc..HEAD -- src/styles/base.css src/styles/pages.css src/styles/components.css src/styles/landing.css`
> On mismatch, treat as a STOP condition.

## Status

- **Priority**: P1
- **Effort**: M
- **Risk**: MEDIUM (CSS specificity can break layouts if not careful — test thoroughly)
- **Depends on**: none (can run in parallel with other plans)
- **Category**: bug / light-mode
- **Planned at**: commit `38ffafc`, 2026-07-23

## Why this matters

The CSS audit found that `[data-theme="light"]` in `base.css` overrides core tokens like sidebar background, 
`glass-card` colors, and navigation, but MISSES these critical components:

- **`.dashboard-card`**, **`.dashboard-hero`**, **`.metric-card`** — these retain dark radial gradient 
  backgrounds in light mode, producing dark boxes on light backgrounds (very visible)
- **`.form-input`** and **`.journal-textarea`** — retain dark `--bg-surface` backgrounds in light mode, 
  making inputs appear as dark boxes inside light cards
- **`.modal-content` / `.modal-card`** — use fixed dark overlay and background colors, so modals appear 
  fully dark inside a light-mode layout
- **`.cta-banner`** in landing — retains a dark gradient `rgba(26, 26, 36, 0.9)` in light mode
- **`.google-btn`** in Login — retains dark border styling in Light Mode

The browser visual audit confirmed these as highly visible issues.

## Current state

### `base.css` existing light mode overrides

The current `[data-theme="light"]` section (lines ~238-306) overrides:
- `--bg-deep`, `--bg-base`, `--bg-surface`, `--bg-elevated`
- `--glass-thin/light/medium/heavy`, `--glass-border`, `--glass-border-hover`
- `--text-primary`, `--text-secondary`, `--text-muted`, `--text-inverse`

These token overrides should cascade to any element that correctly uses CSS variables. The problem is elements
that use **hardcoded hex values** or **dark-specific CSS rules** instead of tokens.

### Key locations needing fixes

**pages.css** — dashboard card dark radial gradient:
```css
/* Find something like: */
.dashboard-card, .dashboard-hero {
  background: radial-gradient(circle at top left, rgba(13,148,136,...), rgba(10,10,15,...));
}
```
This won't be overridden by variable changes because it's a hardcoded gradient.

**components.css** — form input background:
```css
.form-input {
  background: var(--bg-surface); /* ← this IS a variable, so it WILL work if --bg-surface is overridden */
}
```
Verify: does `[data-theme="light"]` already set `--bg-surface` to a light color? If yes, inputs should already work. Test this first before adding overrides.

**components.css** — modal overlay:
```css
.modal-overlay {
  background: rgba(8, 8, 14, 0.72); /* ← HARDCODED — won't change in light mode */
}
```

**landing.css** — CTA banner:
```css
.cta-banner {
  background: rgba(26, 26, 36, 0.9); /* ← HARDCODED */
}
```

## Commands you will need

| Purpose | Command         | Expected on success  |
|---------|-----------------|----------------------|
| Build   | `npm run build` | exit 0, dist created |

## Scope

**In scope** (only files you may modify):
- `src/styles/base.css` — ONLY to add to the `[data-theme="light"]` section
- `src/styles/pages.css` — add light-mode scoped overrides
- `src/styles/components.css` — add light-mode scoped overrides
- `src/styles/landing.css` — add light-mode overrides for CTA and other landing elements

**Out of scope** (do NOT touch):
- Any JSX files — this is CSS-only
- `src/styles/layout.css` — sidebar and nav already covered

## Git workflow

- Branch: `advisor/016-complete-light-mode`
- Commit style: `fix(theme): complete light mode for <section>`
- Do NOT push or open a PR

## Steps

### Step 1: Audit which elements are already working in Light Mode

Before making any changes, start the dev server (`npm run dev`), toggle to Light Mode, and visually check:

1. **Dashboard cards** (`/#/dashboard`): Do `.dashboard-card` items appear light or dark?
2. **Form inputs** (`/#/gratitude`, `/#/journal`): Do input fields appear light or dark?
3. **Modals**: Open the Quick Mood modal on Dashboard — does it appear dark inside a light page?
4. **Login page** (`/#/login`): Does the Google-btn have a dark border?
5. **Landing page** (`/`): Does the CTA banner section stay dark?

Document which ones are broken (dark when they should be light). Only add CSS overrides for elements that are
confirmed to be broken. Do NOT blindly add all overrides — some may already work via token cascade.

### Step 2: Add dark-component-specific light mode overrides to base.css

Open `src/styles/base.css`. Find the `[data-theme="light"]` block (starts around line 238).

Add these CSS custom property overrides **inside** the existing `[data-theme="light"]` block:

```css
[data-theme="light"] {
  /* ... existing overrides ... */

  /* Additional light-mode semantic overrides */
  --overlay-bg: rgba(0, 0, 0, 0.25);          /* softer overlay in light mode */
  --overlay-modal-bg: rgba(100, 116, 139, 0.4); /* modal backdrop in light */
  --dashboard-hero-bg: linear-gradient(135deg, rgba(13, 148, 136, 0.08), rgba(20, 184, 166, 0.04));
  --danger-glow: rgba(239, 68, 68, 0.2);       /* softer in light */
  --success-glow: rgba(34, 197, 94, 0.2);      /* softer in light */
}
```

**Verify**: `npm run build` exits 0.

### Step 3: Fix hardcoded dark backgrounds in pages.css

Open `src/styles/pages.css`. Search for:
- `.dashboard-hero` — find the `background:` property and check if it uses a hardcoded dark color/gradient
- `.metric-card` — check background
- `.dashboard-card` — check background (especially any `radial-gradient` or `rgba(10,10,15)`)

For each hardcoded dark background found, add a scoped light-mode override at the **end** of `pages.css`:

```css
/* ── Light Mode Overrides (Plan 016) ────────────────────────── */
[data-theme="light"] .dashboard-hero {
  background: var(--dashboard-hero-bg, linear-gradient(135deg, rgba(13, 148, 136, 0.08), rgba(20, 184, 166, 0.04)));
  border-color: rgba(13, 148, 136, 0.15);
}

[data-theme="light"] .metric-card {
  background: rgba(255, 255, 255, 0.7);
  border-color: rgba(0, 0, 0, 0.08);
}

[data-theme="light"] .daily-quote-card {
  background: rgba(255, 255, 255, 0.8);
}

[data-theme="light"] .mood-chart-bar {
  background: rgba(13, 148, 136, 0.2);
}

[data-theme="light"] .mood-chart-bar.has-score {
  background: var(--primary-gradient);
}

[data-theme="light"] .task-empty {
  background: rgba(248, 250, 252, 0.8);
}

[data-theme="light"] .mental-state-badge {
  background: rgba(255, 255, 255, 0.9);
  border-color: rgba(0, 0, 0, 0.1);
}

[data-theme="light"] .reminder-pill {
  background: rgba(248, 250, 252, 0.9);
  border-color: rgba(13, 148, 136, 0.2);
}
```

Note: Only add overrides for elements you CONFIRMED were broken in Step 1. Skip any that already work.

**Verify**: `npm run build` exits 0. Toggle Light Mode on Dashboard — cards should have light backgrounds.

### Step 4: Fix modal overlay and modal card in components.css

Open `src/styles/components.css`. Find `.modal-overlay` background (look for `rgba(8, 8, 14, ...)`).

Append to end of `components.css`:

```css
/* ── Light Mode Modal Fixes (Plan 016) ───────────────────────── */
[data-theme="light"] .modal-overlay {
  background: rgba(100, 116, 139, 0.35);
  backdrop-filter: blur(4px);
  -webkit-backdrop-filter: blur(4px);
}

[data-theme="light"] .modal-card,
[data-theme="light"] .modal-content {
  background: rgba(255, 255, 255, 0.95);
  border-color: rgba(0, 0, 0, 0.1);
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.15);
}

[data-theme="light"] .modal-title {
  color: var(--text-primary);
}

[data-theme="light"] .modal-subtitle {
  color: var(--text-secondary);
}

/* Login google-btn light mode */
[data-theme="light"] .google-btn {
  background: #ffffff;
  border-color: rgba(0, 0, 0, 0.15);
  color: #3c4043;
}

[data-theme="light"] .google-btn:hover {
  background: #f8f9fa;
  border-color: rgba(0, 0, 0, 0.25);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}
```

**Verify**: `npm run build` exits 0. Open Quick Mood modal in Light Mode — should appear light/white.

### Step 5: Fix CTA banner and landing elements in landing.css

Open `src/styles/landing.css`. Find `.cta-banner` background property.

Append to end of `landing.css`:

```css
/* ── Light Mode Landing Fixes (Plan 016) ─────────────────────── */
[data-theme="light"] .cta-banner {
  background: rgba(255, 255, 255, 0.85);
  border-color: rgba(13, 148, 136, 0.2);
}

[data-theme="light"] .cta-banner-glow {
  opacity: 0.15;
}

[data-theme="light"] .cta-title,
[data-theme="light"] .cta-subtitle {
  color: var(--text-primary);
}

[data-theme="light"] .stats-bar {
  background: rgba(241, 245, 249, 0.9);
  border-color: rgba(0, 0, 0, 0.06);
}

[data-theme="light"] .stats-value {
  color: var(--text-primary);
}

[data-theme="light"] .landing-nav {
  background: rgba(255, 255, 255, 0.9);
  border-bottom-color: rgba(0, 0, 0, 0.08);
}

[data-theme="light"] .landing-footer {
  background: rgba(241, 245, 249, 0.9);
  border-top-color: rgba(0, 0, 0, 0.08);
}
```

**Verify**: `npm run build` exits 0. Navigate to Landing in Light Mode — CTA banner should be light.

### Step 6: Verify form inputs and textareas

Check `src/styles/components.css` for `.form-input` — it likely uses `background: var(--bg-surface)`. Since 
`[data-theme="light"]` already overrides `--bg-surface` to a light color, inputs SHOULD work correctly.

If `.form-input` uses a hardcoded dark background, add this to the components.css light-mode block:
```css
[data-theme="light"] .form-input,
[data-theme="light"] .journal-textarea {
  background: rgba(255, 255, 255, 0.9);
  border-color: rgba(0, 0, 0, 0.12);
  color: var(--text-primary);
}

[data-theme="light"] .form-input:focus,
[data-theme="light"] .journal-textarea:focus {
  border-color: var(--primary-500);
  box-shadow: 0 0 0 3px rgba(13, 148, 136, 0.15);
}
```

**Verify**: `npm run build` exits 0. Check Journal, Gratitude, Goals in Light Mode — inputs should be white/light.

## Test plan

Visual verification in browser (`npm run dev`):
1. Toggle to Light Mode on every page in the app:
   - Dashboard: cards, metric strip, quote card, mood tiles should all be light
   - Journal: two-column layout with light inputs and editor
   - Gratitude: form card and wall cards should be light
   - Goals: tree cards should be light with visible borders
   - Pomodoro: timer card and settings card should be light
   - Login: Google button should have proper light styling
   - Landing: CTA banner, stats bar, footer should be light
2. Check that DARK Mode still looks correct after all the `[data-theme="light"]` additions (they should be scoped and not affect dark mode)
3. Switch back and forth between Light and Dark — transitions should be smooth (CSS variables cascade instantly)

## Done criteria

- [ ] `npm run build` exits 0
- [ ] Dark mode looks unchanged from before
- [ ] In Light Mode, Dashboard cards are light (not dark)
- [ ] In Light Mode, form inputs are white/light (not dark)
- [ ] In Light Mode, Quick Mood modal is light (not dark overlay with dark card)
- [ ] In Light Mode, Landing CTA banner is light
- [ ] Google login button has correct light mode border/background
- [ ] No files outside the in-scope list are modified
- [ ] `plans/README.md` status row updated to DONE

## STOP conditions

- Build fails — syntax error in CSS; revert the last added block and check for unclosed braces.
- A `[data-theme="light"]` override makes Dark Mode look wrong (specificity override leaking). Check selector: `[data-theme="light"] .class` should ONLY apply in light mode.
- A particular element already works correctly in Light Mode via token cascade — do NOT add a redundant override for it.

## Maintenance notes

- The `--overlay-bg` and `--overlay-modal-bg` tokens added to `:root` / `[data-theme="light"]` in Step 2 should be used by any future overlay/modal instead of hardcoded rgba values.
- When adding new components to the app: always use CSS token variables (`var(--bg-surface)`) rather than hardcoded colors. This ensures automatic light/dark mode support without needing per-component overrides.
- The `[data-theme="light"]` block in `base.css` is the single source of truth for the light theme. Do not create a separate light-mode CSS file.
