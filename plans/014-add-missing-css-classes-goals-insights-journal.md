# Plan 014: Add missing CSS classes for Goals, Insights, Journal, and AuthGuard pages

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md`.
>
> **Drift check (run first)**: `git diff --stat 38ffafc..HEAD -- src/pages/Goals.jsx src/pages/Insights.jsx src/pages/Journal.jsx src/components/AuthGuard.jsx src/styles/pages.css`
> On mismatch, treat as a STOP condition.

## Status

- **Priority**: P2
- **Effort**: L
- **Risk**: LOW
- **Depends on**: none (but run after 013 — the page-shell/page-title classes from 013 are needed by Goals and Journal too)
- **Category**: tech-debt / critical-missing-styles
- **Planned at**: commit `38ffafc`, 2026-07-23

## Why this matters

The CSS audit identified **multiple CSS classes referenced in JSX that have zero CSS definitions in any 
stylesheet**. This means these pages are structurally unstyled — their layouts rely entirely on browser 
defaults, causing visual breakdown:

| Class | Used in | Missing from CSS |
|---|---|---|
| `.goals-tree` | Goals.jsx:262 | all stylesheets |
| `.life-goal-item` | Goals.jsx:269 | all stylesheets |
| `.goal-header` | Goals.jsx:271 | all stylesheets |
| `.goal-title-wrapper` | Goals.jsx:272 | all stylesheets |
| `.weekly-goals-container` | Goals.jsx:297 | all stylesheets |
| `.weekly-goal-item` | Goals.jsx:305 | all stylesheets |
| `.daily-tasks-container` | Goals.jsx:334 | all stylesheets |
| `.insights-page` | Insights.jsx:73 | all stylesheets |
| `.insights-header` | Insights.jsx:74 | all stylesheets |
| `.insights-actions` | Insights.jsx:79 | all stylesheets |
| `.insights-hero` | Insights.jsx:90 | all stylesheets |
| `.insights-hero__stat` | Insights.jsx:91 | all stylesheets |
| `.insights-hero__label` | Insights.jsx:92 | all stylesheets |
| `.insights-hero__value` | Insights.jsx:93 | all stylesheets |
| `.insights-hero__sub` | Insights.jsx:94 | all stylesheets |
| `.insights-section` | Insights.jsx:109 | all stylesheets |
| `.insights-section__head` | Insights.jsx:110 | all stylesheets |
| `.section-title-sm` | Insights.jsx:111 | all stylesheets |
| `.range-toggle` | Insights.jsx:112 | all stylesheets |
| `.range-toggle__btn` | Insights.jsx:119 | all stylesheets |
| `.insights-grid-2` | Insights.jsx:131 | all stylesheets |
| `.bar-list` | Insights.jsx:137 | all stylesheets |
| `.goals-donut` | Insights.jsx:152 | all stylesheets |
| `.goals-donut__meta` | Insights.jsx:154 | all stylesheets |
| `.insights-cards` | Insights.jsx:199 | all stylesheets |
| `.insight-card` | Insights.jsx:201 | all stylesheets |
| `.insight-card__icon` | Insights.jsx:202 | all stylesheets |
| `.insight-card__title` | Insights.jsx:204 | all stylesheets |
| `.insight-card__body` | Insights.jsx:205 | all stylesheets |
| `.insights-footer` | Insights.jsx:212 | all stylesheets |
| `.journal-editor-grid` | Journal.jsx | all stylesheets |
| `.journal-sidebar-list` | Journal.jsx | all stylesheets |
| `.loading-container` | AuthGuard.jsx:9 | all stylesheets |
| `.loading-text` | AuthGuard.jsx:11 | all stylesheets |
| `.mood-btn` | EmaPrompt.jsx:41 | all stylesheets |

## Current state

### Files in scope

- `src/styles/pages.css` — ADD all missing CSS class definitions here at the end
- `src/pages/Goals.jsx` — uses the missing goal tree classes
- `src/pages/Insights.jsx` — uses all missing `.insights-*` BEM classes
- `src/pages/Journal.jsx` — uses `.journal-editor-grid` and `.journal-sidebar-list`
- `src/components/AuthGuard.jsx` — uses `.loading-container` and `.loading-text`
- `src/components/EmaPrompt.jsx` — uses `.mood-btn`

### Code excerpts (verify before starting)

**Goals.jsx:262-270**
```jsx
<div className="goals-tree">
  {lifeGoals.map((lg) => {
    return (
      <div key={lg.id} className="life-goal-item">
        <div className="goal-header" onClick={() => toggleExpand(lg.id)}>
          <div className="goal-title-wrapper">
```

**Insights.jsx:73-79**
```jsx
<div className="insights-page">
  <header className="insights-header">
    <div>
      <h1 className="page-title">...</h1>
    </div>
    <div className="insights-actions">
```

### Repo conventions

- BEM naming is already used in `insights-page` — follow `block__element--modifier` where established.
- Spacing tokens from `base.css`: `--space-xs/sm/md/lg/xl/2xl/3xl`
- All colors from tokens: `--text-primary/secondary/muted`, `--primary-*`, `--glass-*`, `--bg-*`
- Font sizes from tokens: `--fs-xs/small/body/h4/h3/h2/h1/display`
- Border radius tokens: `--radius-sm/md/lg/xl/full`

## Commands you will need

| Purpose | Command         | Expected on success  |
|---------|-----------------|----------------------|
| Build   | `npm run build` | exit 0, dist created |

## Scope

**In scope** (only files you may modify):
- `src/styles/pages.css` — APPEND new CSS sections at end
- (No JSX file changes needed — the classes already exist in JSX; we're only adding the CSS)
- Exception: `src/components/EmaPrompt.jsx` may need minor JSX updates if `.mood-btn` class needs context

**Out of scope** (do NOT touch):
- `src/styles/base.css` — token definitions only
- `src/styles/components.css` — do not add page-specific styles here
- `src/pages/*.jsx` — no JSX changes needed for this plan (purely CSS additions)

## Git workflow

- Branch: `advisor/014-add-missing-css-classes`
- Commit style: `feat(css): add missing CSS for <section name>`
- Do NOT push or open a PR

## Steps

### Step 1: Add Goals tree CSS

Append to end of `src/styles/pages.css`:

```css
/* ═══════════════════════════════════════════════════════════
   Plan 014 — Missing CSS Classes
   ═══════════════════════════════════════════════════════════ */

/* ── Goals Tree ─────────────────────────────────────────────── */
.goals-tree {
  display: flex;
  flex-direction: column;
  gap: var(--space-sm);
}

.life-goal-item {
  background: var(--glass-light);
  border: 1px solid var(--glass-border);
  border-radius: var(--radius-md);
  overflow: hidden;
  transition: border-color var(--transition-fast);
}

.life-goal-item:hover {
  border-color: var(--glass-border-hover);
}

.goal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.75rem var(--space-md);
  cursor: pointer;
  user-select: none;
  transition: background var(--transition-fast);
}

.goal-header:hover {
  background: var(--glass-medium);
}

.goal-title-wrapper {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex: 1;
  min-width: 0;
}

.weekly-goals-container {
  padding: var(--space-sm) var(--space-md) var(--space-md);
  border-top: 1px solid var(--glass-border);
  display: flex;
  flex-direction: column;
  gap: var(--space-xs);
}

.weekly-goal-item {
  padding: 0.5rem var(--space-sm);
  border-radius: var(--radius-sm);
  transition: background var(--transition-fast);
}

.weekly-goal-item:hover {
  background: var(--glass-light);
}

.daily-tasks-container {
  padding: var(--space-xs) var(--space-sm) var(--space-sm) var(--space-xl);
  display: flex;
  flex-direction: column;
  gap: var(--space-xs);
}

/* ── AuthGuard Loading ──────────────────────────────────────── */
.loading-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  gap: var(--space-md);
}

.loading-text {
  font-size: var(--fs-body);
  color: var(--text-muted);
  font-weight: 500;
}

/* ── EMA Prompt Mood Buttons ────────────────────────────────── */
.mood-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2.5rem;
  height: 2.5rem;
  border-radius: var(--radius-full);
  font-size: 1.2rem;
  background: var(--glass-light);
  border: 1px solid var(--glass-border);
  cursor: pointer;
  transition: background var(--transition-fast), border-color var(--transition-fast), transform var(--transition-fast);
}

.mood-btn:hover {
  background: var(--glass-medium);
  border-color: var(--glass-border-hover);
  transform: scale(1.1);
}

.mood-btn.is-selected {
  background: var(--primary-gradient-soft);
  border-color: var(--primary-400);
}

/* ── Insights Page ──────────────────────────────────────────── */
.insights-page {
  display: flex;
  flex-direction: column;
  gap: var(--space-xl);
}

.insights-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: var(--space-md);
  flex-wrap: wrap;
}

.insights-actions {
  display: flex;
  gap: var(--space-sm);
  align-items: center;
}

/* Hero stats strip */
.insights-hero {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: var(--space-xl);
  padding: var(--space-xl);
  text-align: center;
}

@media (max-width: 640px) {
  .insights-hero {
    grid-template-columns: 1fr;
    gap: var(--space-md);
  }
}

.insights-hero__stat {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.25rem;
}

.insights-hero__label {
  font-size: var(--fs-small);
  color: var(--text-muted);
  text-transform: uppercase;
  letter-spacing: 0.04em;
  font-weight: 600;
}

.insights-hero__value {
  font-size: var(--fs-h2);
  font-weight: 800;
  color: var(--text-primary);
  line-height: 1.1;
}

.insights-hero__value small {
  font-size: var(--fs-body);
  font-weight: 500;
  color: var(--text-muted);
  vertical-align: middle;
}

.insights-hero__sub {
  font-size: var(--fs-small);
  color: var(--text-secondary);
}

/* Sections */
.insights-section {
  padding: var(--space-xl);
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
}

.insights-section__head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--space-sm);
}

.section-title-sm {
  font-size: var(--fs-h4);
  font-weight: 700;
  color: var(--text-primary);
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

/* Range toggle (date selector tabs) */
.range-toggle {
  display: flex;
  gap: 0.25rem;
  background: var(--bg-surface);
  padding: 0.25rem;
  border-radius: var(--radius-full);
  border: 1px solid var(--glass-border);
}

.range-toggle__btn {
  padding: 0.3rem 0.85rem;
  border-radius: var(--radius-full);
  font-size: var(--fs-small);
  font-weight: 500;
  background: transparent;
  border: none;
  color: var(--text-secondary);
  cursor: pointer;
  transition: background var(--transition-fast), color var(--transition-fast);
}

.range-toggle__btn:hover {
  background: var(--glass-light);
  color: var(--text-primary);
}

.range-toggle__btn.is-active {
  background: var(--primary-gradient);
  color: var(--text-inverse);
}

/* 2-column grid for charts */
.insights-grid-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--space-xl);
}

@media (max-width: 768px) {
  .insights-grid-2 {
    grid-template-columns: 1fr;
  }
}

/* Bar rows (category distribution) */
.bar-list {
  display: flex;
  flex-direction: column;
  gap: var(--space-sm);
}

/* Goals donut + meta */
.goals-donut {
  display: flex;
  align-items: center;
  gap: var(--space-xl);
}

.goals-donut__meta {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.goals-donut__meta p {
  font-size: var(--fs-small);
  color: var(--text-secondary);
}

.goals-donut__meta strong {
  color: var(--text-primary);
  font-weight: 700;
}

/* Insight cards */
.insights-cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: var(--space-md);
}

.insight-card {
  display: flex;
  align-items: flex-start;
  gap: var(--space-md);
  padding: var(--space-lg);
}

.insight-card--tip    { border-left: 3px solid var(--primary-400); }
.insight-card--warn   { border-left: 3px solid var(--accent-400); }
.insight-card--danger { border-left: 3px solid var(--danger); }

.insight-card__icon {
  flex-shrink: 0;
  width: 2rem;
  height: 2rem;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1.1rem;
  color: var(--primary-400);
}

.insight-card--tip    .insight-card__icon { color: var(--primary-400); }
.insight-card--warn   .insight-card__icon { color: var(--accent-400); }
.insight-card--danger .insight-card__icon { color: var(--danger); }

.insight-card__title {
  font-size: var(--fs-body);
  font-weight: 700;
  color: var(--text-primary);
  margin-bottom: 0.25rem;
}

.insight-card__body {
  font-size: var(--fs-small);
  color: var(--text-secondary);
  line-height: 1.6;
}

.insights-footer {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font-size: var(--fs-xs);
  color: var(--text-muted);
  padding-top: var(--space-sm);
}

/* ── Journal Grid Layout ────────────────────────────────────── */
.journal-editor-grid {
  display: grid;
  grid-template-columns: 1fr 340px;
  gap: var(--space-xl);
  min-height: 0;
}

@media (max-width: 1024px) {
  .journal-editor-grid {
    grid-template-columns: 1fr;
  }
}

.journal-sidebar-list {
  display: flex;
  flex-direction: column;
  gap: var(--space-sm);
  max-height: 600px;
  overflow-y: auto;
}
```

**Verify**: `npm run build` exits 0.

### Step 2: Verify the classes render correctly

1. Open `npm run dev` and navigate to `/#/insights`.
   - Confirm the page shows a proper stats hero (3 columns), charts section, grid layout
   - Confirm range toggle buttons look like a pill selector
   - Confirm insight cards show left-colored borders
2. Navigate to `/#/goals`.
   - Confirm life goal items have a card border that lights up on hover
   - Confirm the goal tree has proper indentation for weekly/daily levels
3. Navigate to `/#/journal`.
   - Confirm the editor takes up the left 2/3 and the sidebar list is on the right

### Step 3: Light Mode verification

In Light Mode (click theme toggle in sidebar):
1. `/#/insights`: Hero stats, range toggle, insight cards should all be readable with light backgrounds
2. `/#/goals`: Tree items should maintain border definition against light background
3. (Light mode for these components inherits the `[data-theme="light"]` CSS variable overrides already defined in `base.css`)

## Test plan

Manual — no automated test infrastructure. Verify:
- `/#/insights`: Full page layout is visible with proper sections, hero stats, charts, cards
- `/#/goals`: Goal tree structure has visible card borders and hierarchy indentation
- `/#/journal`: Two-column editor/sidebar layout works
- Build passes: `npm run build` exits 0

## Done criteria

- [ ] `npm run build` exits 0
- [ ] Insights page displays properly: 3-column stats hero, 2-column chart grid, insight cards with colored borders
- [ ] Goals tree has visible borders, hover states, and proper indentation
- [ ] Journal shows two-column layout (editor left, sidebar right)
- [ ] No files outside the in-scope list are modified
- [ ] `plans/README.md` status row updated to DONE

## STOP conditions

- Build fails after CSS additions — check for syntax errors; revert last block added.
- A CSS class name doesn't match what's in JSX exactly (case-sensitive).
- CSS additions visually break an existing page (selector specificity conflict) — narrow the CSS selector.

## Maintenance notes

- `section-title-sm` is a shared utility that any section heading can use. If future pages add headings inside cards/sections, use this class.
- `range-toggle` and `range-toggle__btn` should be used for any segmented button control (dates, filters, view toggles) across the app — keep it unified.
- The `journal-editor-grid` column widths (1fr / 340px) are chosen based on typical sidebar list card widths. If the journal sidebar grows or shrinks, adjust the `340px` value in this plan's CSS block.
