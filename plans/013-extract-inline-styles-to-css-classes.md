# Plan 013: Extract inline styles from Gratitude, Pomodoro, Meditation, and Login pages into CSS classes

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md`.
>
> **Drift check (run first)**: `git diff --stat 38ffafc..HEAD -- src/pages/Gratitude.jsx src/pages/Pomodoro.jsx src/pages/Meditation.jsx src/pages/Login.jsx src/styles/pages.css`
> On mismatch, treat as a STOP condition.

## Status

- **Priority**: P2
- **Effort**: L
- **Risk**: LOW
- **Depends on**: none
- **Category**: tech-debt / ux
- **Planned at**: commit `38ffafc`, 2026-07-23

## Why this matters

Four pages — Gratitude, Pomodoro, Meditation, and Login — are built almost entirely with raw `style={{...}}` 
inline style objects rather than CSS classes. This causes:
- **Visual inconsistency**: spacing, typography, and borders are arbitrary per-component rather than using 
  design tokens, so pages feel mismatched in padding, font scale, and card height
- **Theme breakage**: inline styles bypass `[data-theme="light"]` CSS variable overrides entirely, so many 
  elements stay dark even in Light Mode
- **Maintenance hell**: each layout change requires hunting scattered inline objects instead of editing CSS

`Insights.jsx` — the best-structured page — uses exclusively CSS classes. All other pages should match it.

## Current state

### Files in scope

- `src/pages/Gratitude.jsx` — header, columns, cards, form, history wall: all inline styles
- `src/pages/Pomodoro.jsx` — right column, stats card, settings card: all inline styles
- `src/pages/Meditation.jsx` — script selector, breathing widget, phrase, controls: all inline styles
- `src/pages/Login.jsx` — mascot wrapper, error box, divider, back button: all inline styles
- `src/styles/pages.css` — add all new CSS classes here (at the end)

### Current state excerpts

**Gratitude.jsx:77-84 (page wrapper)**
```jsx
<div className="fade-in-up" style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
  <div>
    <h1 style={{ fontSize: 'var(--fs-h1)' }}>Gratitude Board</h1>
    <p style={{ color: 'var(--text-secondary)' }}>...</p>
  </div>
  <div className="page-split-grid-reverse">
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
```

**Pomodoro.jsx:131-132 (page wrapper)**
```jsx
<div className="fade-in-up" style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
```

**Pomodoro.jsx:144 (timer card extra padding)**
```jsx
<div className="glass-card timer-widget" style={{ padding: '2.5rem 2rem 2rem' }}>
```

**Login.jsx:66 (mascot wrapper)**
```jsx
<div style={{ display: 'flex', justifyContent: 'center', marginBottom: '1rem' }}>
```

### Repo conventions

- CSS classes live in `src/styles/pages.css` (for page-specific rules) and `src/styles/components.css` (for reusable components).
- Existing exemplar: `src/pages/Insights.jsx` uses `.insights-page`, `.insights-header`, `.insights-grid-2`, `.glass-card.insights-section` — follow this naming pattern.
- All spacing uses `var(--space-sm/md/lg/xl/2xl)` tokens; all font sizes use `var(--fs-*)` tokens; all colors use `var(--text-*)`, `var(--bg-*)`, `var(--glass-*)` tokens.
- Look at `src/styles/base.css` lines 62-70 for the full spacing token list.

## Commands you will need

| Purpose | Command         | Expected on success  |
|---------|-----------------|----------------------|
| Build   | `npm run build` | exit 0, dist created |

## Scope

**In scope** (only files you may modify):
- `src/pages/Gratitude.jsx`
- `src/pages/Pomodoro.jsx`
- `src/pages/Meditation.jsx`
- `src/pages/Login.jsx`
- `src/styles/pages.css` — APPEND new classes at end

**Out of scope** (do NOT touch):
- `src/styles/base.css` — token definitions only
- `src/styles/components.css` — do not add page-specific styles here
- `src/pages/Goals.jsx` — has its own separate plan
- `src/pages/Journal.jsx` — has its own separate plan
- Any context, service, or utility files

## Git workflow

- Branch: `advisor/013-extract-inline-styles`
- Commit style: `refactor(css): extract inline styles from <PageName>` (one commit per page)
- Do NOT push or open a PR

## Steps

### Step 1: Add new CSS classes to pages.css

Append the following block to the **end** of `src/styles/pages.css`:

```css
/* ═══════════════════════════════════════════════════════════
   Plan 013 — Extracted Inline Styles
   ═══════════════════════════════════════════════════════════ */

/* ── Page Shell (shared by Gratitude, Pomodoro, Meditation) ── */
.page-shell {
  display: flex;
  flex-direction: column;
  gap: var(--space-xl);
}

.page-header-block {
  display: flex;
  flex-direction: column;
  gap: var(--space-xs);
}

.page-title {
  font-size: var(--fs-h1);
  font-weight: 800;
  color: var(--text-primary);
}

.page-subtitle {
  color: var(--text-secondary);
  font-size: var(--fs-body);
  line-height: 1.6;
}

/* ── Gratitude Page ─────────────────────────────────────────── */
.gratitude-columns {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
}

.gratitude-section-title {
  font-size: var(--fs-h4);
  font-weight: 700;
  color: var(--text-primary);
}

.gratitude-form-card {
  padding: var(--space-xl);
}

.gratitude-form-icon-wrapper {
  display: flex;
  justify-content: center;
  margin-bottom: 1.25rem;
}

.gratitude-form-title {
  font-size: var(--fs-h4);
  font-weight: 700;
  text-align: center;
  margin-bottom: 0.25rem;
  color: var(--text-primary);
}

.gratitude-form-date {
  font-size: var(--fs-small);
  color: var(--text-muted);
  text-align: center;
  margin-bottom: var(--space-lg);
}

.gratitude-form-inner {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
}

.gratitude-save-message {
  padding: 0.6rem;
  background: var(--glass-heavy);
  border: 1px solid var(--glass-border);
  border-radius: var(--radius-md);
  font-size: var(--fs-small);
  color: var(--primary-500);
  font-weight: 600;
  text-align: center;
}

.gratitude-wall-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: var(--space-md);
  max-height: 580px;
  overflow-y: auto;
  padding-right: 0.25rem;
}

.gratitude-wall-card {
  padding: 1.25rem;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.gratitude-wall-card-date {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  border-bottom: 1px solid var(--glass-border);
  padding-bottom: 0.5rem;
  color: var(--text-muted);
  font-size: var(--fs-small);
  font-weight: 600;
}

.gratitude-wall-list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding-left: 0.5rem;
  list-style: none;
}

.gratitude-wall-list li {
  font-size: var(--fs-small);
  color: var(--text-secondary);
  padding-left: 1rem;
  position: relative;
}

.gratitude-wall-list li::before {
  content: '•';
  position: absolute;
  left: 0;
  color: var(--primary-400);
}

.gratitude-empty {
  padding: var(--space-2xl);
  text-align: center;
  color: var(--text-muted);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-md);
}

.gratitude-empty p {
  font-size: var(--fs-small);
}

/* ── Pomodoro Right Column ──────────────────────────────────── */
.pomodoro-sidebar {
  display: flex;
  flex-direction: column;
  gap: var(--space-lg);
}

.pomodoro-sidebar-title {
  font-size: var(--fs-h4);
  font-weight: 700;
  color: var(--text-primary);
}

.pomodoro-stat-card,
.pomodoro-settings-card {
  padding: var(--space-lg);
}

.pomodoro-card-heading {
  font-weight: 700;
  font-size: var(--fs-body);
  margin-bottom: var(--space-md);
  display: flex;
  align-items: center;
  gap: 0.5rem;
  color: var(--text-primary);
}

.pomodoro-stat-rows {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.pomodoro-stat-row {
  display: flex;
  justify-content: space-between;
  font-size: var(--fs-small);
}

.pomodoro-stat-row span {
  color: var(--text-secondary);
}

.pomodoro-settings-rows {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
}

/* ── Meditation Page ────────────────────────────────────────── */
.meditation-script-selector {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.meditation-script-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 0.75rem;
}

.meditation-script-btn {
  padding: 0.75rem 1rem;
  text-align: left;
  background: var(--glass-light);
  border: 1px solid var(--glass-border);
  border-radius: var(--radius-md);
  cursor: pointer;
  transition: border-color var(--transition-fast), background var(--transition-fast);
}

.meditation-script-btn.is-active {
  border-color: var(--primary-400);
  background: var(--primary-gradient-soft);
}

.meditation-script-name {
  font-size: var(--fs-small);
  font-weight: 600;
  color: var(--text-primary);
}

.meditation-script-duration {
  font-size: var(--fs-xs);
  color: var(--text-muted);
  margin-top: 0.2rem;
}

.meditation-breathing-widget {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1.5rem;
  padding: var(--space-xl);
}

.meditation-phrase {
  text-align: center;
  font-size: var(--fs-h4);
  font-weight: 600;
  color: var(--text-primary);
  min-height: 3rem;
  display: flex;
  align-items: center;
}

.meditation-controls {
  display: flex;
  gap: var(--space-md);
  align-items: center;
  justify-content: center;
}

.meditation-time-remaining {
  font-size: var(--fs-small);
  color: var(--text-muted);
  text-align: center;
}

/* ── Login Page ─────────────────────────────────────────────── */
.login-mascot-wrapper {
  display: flex;
  justify-content: center;
  margin-bottom: var(--space-md);
}

.login-mascot-img {
  width: 72px;
  height: 72px;
  object-fit: contain;
  animation: float 3s ease-in-out infinite alternate;
}

.login-error-banner {
  padding: 0.75rem var(--space-md);
  background-color: var(--danger-glow);
  color: var(--danger);
  border-radius: var(--radius-md);
  font-size: var(--fs-small);
  margin-bottom: var(--space-lg);
  font-weight: 500;
  text-align: left;
  border: 1px solid rgba(239, 68, 68, 0.2);
}

.login-google-expanded {
  background: var(--bg-surface);
  padding: var(--space-md);
  border-radius: var(--radius-md);
  border: 1px solid var(--glass-border);
  text-align: left;
}

.login-google-input-row {
  display: flex;
  gap: 0.5rem;
  margin-bottom: 0.5rem;
}

.login-divider {
  display: flex;
  align-items: center;
  margin-block: var(--space-md);
  color: var(--text-muted);
  font-size: var(--fs-xs);
}

.login-divider-line {
  flex: 1;
  border: none;
  border-top: 1px solid var(--glass-border);
}

.login-divider-text {
  padding-inline: 0.75rem;
  font-weight: 500;
}

.login-back-btn {
  font-size: var(--fs-xs);
  color: var(--text-muted);
  cursor: pointer;
  background: none;
  border: none;
  display: flex;
  align-items: center;
  gap: 0.25rem;
}

.login-dev-form {
  margin-top: 0;
  padding-top: 0;
  border: none;
}

.login-field-icon-wrapper {
  position: relative;
}

.login-field-icon {
  position: absolute;
  left: 0.9rem;
  top: 50%;
  transform: translateY(-50%);
  color: var(--text-muted);
  pointer-events: none;
}

.login-field-with-icon {
  padding-left: 2.5rem;
}

.login-footnote {
  font-size: var(--fs-xs);
  color: var(--text-muted);
  margin-top: var(--space-xl);
}

.login-google-img {
  width: 18px;
  height: 18px;
}
```

**Verify**: `npm run build` exits 0.

### Step 2: Refactor Gratitude.jsx

Open `src/pages/Gratitude.jsx`. Replace every inline `style={{...}}` prop with the corresponding CSS class:

Key replacements:
- Root `<div>`: remove `style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}` → add class `page-shell`
- `<h1>`: remove `style={{ fontSize: 'var(--fs-h1)' }}` → add class `page-title`
- `<p>` subtitle: remove `style={{ color: 'var(--text-secondary)' }}` → add class `page-subtitle`
- Left column outer `<div>`: replace inline flex/gap style → add class `gratitude-columns` 
- Section heading `<h2>`: replace inline style → class `gratitude-section-title`
- Form card `<div className="glass-card">`: remove `style={{ padding: '2rem' }}` → class `gratitude-form-card`
- Icon wrapper `<div>`: remove inline style → class `gratitude-form-icon-wrapper`
- Form title `<h3>`: remove inline style → class `gratitude-form-title`
- Form date `<p>`: remove inline style → class `gratitude-form-date`
- `<form>`: remove `style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}` → class `gratitude-form-inner`
- Save message `<div>`: remove inline style → class `gratitude-save-message`
- Save button: remove `style={{ width: '100%', marginTop: '0.5rem', gap: '0.5rem' }}` — the `btn btn-primary` class already centers; add `style={{ width: '100%' }}` only if needed, or use a utility class
- History wall outer `<div>` (right column): remove inline style → class `gratitude-columns`
- Wall grid `<div>`: remove inline grid style → class `gratitude-wall-grid`
- Each wall card `<div className="glass-card">`: remove `style={{ padding: '1.25rem', ... }}` → class `gratitude-wall-card`
- Card date header `<div>`: remove inline style → class `gratitude-wall-card-date`
- Card `<ul>`: remove inline style → class `gratitude-wall-list`
- Each `<li>`: remove inline style (the CSS `.gratitude-wall-list li` handles it now)
- Empty state card: remove `style={{ padding: '3rem', textAlign: 'center', ... }}` → class `gratitude-empty`
- Loading state `<div>`: remove inline style (just leave `textAlign: center` or add `.text-center` utility)

**Verify**: `grep -n "style={{" src/pages/Gratitude.jsx` — ideally 0 matches. `npm run build` exits 0.

### Step 3: Refactor Pomodoro.jsx right column and header

Open `src/pages/Pomodoro.jsx`. Replace inline styles:

- Root `<div>`: replace `style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}` → class `page-shell`
- Header `<h1>`: replace inline font-size style → class `page-title`
- Header `<p>`: replace color style → class `page-subtitle`
- Timer card: remove `style={{ padding: '2.5rem 2rem 2rem' }}` — add this padding to `.timer-widget` CSS already defined in pages.css (check that `.timer-widget` exists; if not, add `padding: 2.5rem var(--space-xl) var(--space-xl);` to it)
- Right column outer `<div>`: remove `style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}` → class `pomodoro-sidebar`
- Right column `<h2>`: remove inline style → class `pomodoro-sidebar-title`
- Stat card `<div className="glass-card">`: remove `style={{ padding: '1.5rem' }}` → class `pomodoro-stat-card`
- Stat card `<h4>`: remove inline style → class `pomodoro-card-heading`
- Stat row container `<div>`: remove inline flex style → class `pomodoro-stat-rows`
- Each stat `<div>`: remove inline flex+justify style → class `pomodoro-stat-row`
- Each `<span>` label: remove color style (handled by `.pomodoro-stat-row span` CSS)
- Settings card `<div className="glass-card">`: remove `style={{ padding: '1.5rem' }}` → class `pomodoro-settings-card`
- Settings heading `<h4>`: remove inline style → class `pomodoro-card-heading`; add `cursor: pointer` to the class if it still serves as the accordion trigger
- Settings inner form `<div>`: remove flex style → class `pomodoro-settings-rows`
- Number inputs: remove `style={{ fontSize: '0.9rem', padding: '0.5rem' }}` — the `.form-input` class already handles padding; leave empty
- Timer control buttons: replace `style={{ padding: '0.75rem', borderRadius: '50%' }}` on icon-only buttons → use a new utility class `.btn-icon` added to `pages.css`:
  ```css
  .btn-icon { padding: 0.75rem; border-radius: var(--radius-full); aspect-ratio: 1; }
  ```
  Add this rule at the end of the pages.css block (inside the Plan 013 section).
- Start/Pause button: remove `style={{ padding: '0.75rem 2rem', gap: '0.5rem' }}` — `.btn.btn-primary` already provides consistent padding; remove the override

**Verify**: `grep -n "style={{" src/pages/Pomodoro.jsx` — ideally 0 or only dynamic style (SVG stroke color which requires JS). `npm run build` exits 0.

### Step 4: Refactor Meditation.jsx

Open `src/pages/Meditation.jsx` (323 lines, ~13KB). Replace inline styles:

- Root `<div>`: replace inline flex+gap → class `page-shell`
- Header elements → classes `page-title`, `page-subtitle`
- Left column (meditation widget area): identify the outermost card wrapping the breathing circle and phrase. Replace its inline padding style with `.meditation-breathing-widget` class.
- Script selector buttons: if they have inline active-state styles, replace with `.meditation-script-btn` and `.is-active` class using CSS class toggling
- Breathing circle: the breathing animation likely uses inline `transform: scale(...)` and `transition` — dynamic scale is acceptable as inline (it's computed by JS). Ensure the container uses `.breathing-circle-outer` CSS class for dimensions; keep only the JS-computed `transform` inline.
- Phrase text: remove any hardcoded font size/color inline → use `.meditation-phrase` class
- Controls `<div>`: replace inline flex → use `.meditation-controls` class
- Reset/play buttons: replace round icon button inline style → use `.btn-icon` class (same as Pomodoro step)
- Meditation tip list: if any `<li>` or `<ul>` has `marginLeft: '1rem'` inline → use a utility class or remove (handled by CSS)

**Verify**: `grep -n "style={{" src/pages/Meditation.jsx` — only dynamic animation-related inline styles should remain. `npm run build` exits 0.

### Step 5: Refactor Login.jsx

Open `src/pages/Login.jsx`. Replace inline styles:

- Mascot wrapper `<div style={{ display: 'flex', justifyContent: 'center', marginBottom: '1rem' }}>` → class `login-mascot-wrapper`
- Mascot `<img style={{ width: '72px', ... animation: ... }}>` → class `login-mascot-img`
- Error div: replace the long inline style → class `login-error-banner`
- Google-expanded `<div style={{ background: 'var(--bg-surface)', padding: ... }}>` → class `login-google-expanded`
- Google input row `<div style={{ display: 'flex', gap: ... }}>` → class `login-google-input-row`
- Google logo `<img style={{ width: '18px', height: '18px' }}>` → class `login-google-img`
- Back button: replace inline style → class `login-back-btn`; add `type="button"` if missing; replace `←` with `<ArrowLeft size={14} />` from lucide (add import)
- Divider `<div>` → class `login-divider`; `<hr>` elements → class `login-divider-line`; text `<span>` → class `login-divider-text`
- Dev login `<form style={{ marginTop: 0, ... }}>` → class `login-dev-form`
- Field icon wrapper `<div style={{ position: 'relative' }}>` → class `login-field-icon-wrapper`
- Icon itself `<User/Mail size={16} style={{ position: 'absolute', ... }}>` → add class `login-field-icon` (remove inline style)
- Input with icon `<input style={{ paddingLeft: '2.5rem' }}>` → add class `login-field-with-icon`
- Submit button: remove `style={{ width: '100%', gap: '0.5rem' }}` — add `style={{ width: '100%' }}` only (gap is handled by `.btn`)
- Footer `<p style={{ fontSize: '0.75rem', ... }}>` → class `login-footnote`
- Footer brand div: remove `style={{ padding: 0 }}` → use `.landing-footer .sidebar-logo { padding: 0; }` in landing.css OR add a scoped CSS rule

**Verify**: `grep -n "style={{" src/pages/Login.jsx` — 0 or only `style={{ width: '100%' }}` on submit button. `npm run build` exits 0.

## Test plan

Manual — load each refactored page in the browser (`npm run dev`):
1. **Gratitude** (`/#/gratitude`): Verify layout matches the previous layout (two-column split, form card on left, wall grid on right). Check in both Light and Dark mode.
2. **Pomodoro** (`/#/pomodoro`): Verify timer card has correct padding, stat and settings cards look the same, icon-only reset/skip buttons are round, start button is full-width-ish.
3. **Meditation** (`/#/meditation`): Verify script selector cards, breathing circle, and controls all look correct.
4. **Login** (`/#/login`): Verify mascot image, error state, Google expanded form, and dev login form all look the same as before.
5. Toggle Light Mode on each page — verify cards, inputs, and backgrounds use light colors correctly.

## Done criteria

- [ ] `npm run build` exits 0
- [ ] `grep -rn "style={{" src/pages/Gratitude.jsx` returns 0 matches (or only `style={{ width: '100%' }}`)
- [ ] `grep -rn "style={{" src/pages/Pomodoro.jsx` returns only dynamic SVG stroke line
- [ ] `grep -rn "style={{" src/pages/Login.jsx` returns 0 or 1 match (submit button width)
- [ ] No new layout regressions visible in browser
- [ ] No files outside the in-scope list are modified
- [ ] `plans/README.md` status row updated to DONE

## STOP conditions

- Build fails after any step — revert that step and report.
- A page's layout is visually broken after removing an inline style (the CSS class doesn't match the inline behavior). Add the missing rule to pages.css and re-verify rather than re-adding inline style.
- An inline style value is computed dynamically at runtime (JS expression) — those must remain inline; document which ones you left.

## Maintenance notes

- The `.btn-icon` class added here is reusable. Any round icon-only button in the app should use it.
- The `.page-shell`, `.page-title`, `.page-subtitle` classes are now a shared page layout pattern. When creating new pages, start with these classes.
- Future: Goals.jsx and Journal.jsx have the same inline-style problem and should be refactored similarly in a follow-up plan (plan 014 covers their missing CSS classes first).
