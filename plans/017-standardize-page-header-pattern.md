# Plan 017: Standardize page header pattern and visual polish across all app pages

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md`.
>
> **Drift check (run first)**: `git diff --stat 38ffafc..HEAD -- src/pages/ src/styles/pages.css`
> On mismatch, treat as a STOP condition.

## Status

- **Priority**: P2
- **Effort**: M
- **Risk**: LOW
- **Depends on**: 013 (page-shell/page-title CSS classes must exist), 014 (missing CSS for Goals/Insights)
- **Category**: ux / visual-consistency
- **Planned at**: commit `38ffafc`, 2026-07-23

## Why this matters

Every app page should look like it belongs to the same product. Currently there are multiple inconsistent patterns:

1. **Page header inconsistency**: Some pages use `<h1 style={{ fontSize: 'var(--fs-h1)' }}>` (inline style), some use `.page-title` class (from Plan 013), some use custom heading patterns. After Plans 012-013 are done, Goals and Journal still may have inline styles.

2. **Section heading inconsistency**: Right-column section headings use `<h2 style={{ fontSize: '1.25rem', fontWeight: 700 }}>` in Goals, Pomodoro, Gratitude — which doesn't use design tokens and creates arbitrary sizes.

3. **Card padding inconsistency**: Different pages apply different padding to `.glass-card`:
   - Gratitude: `padding: '2rem'` 
   - Pomodoro settings: `padding: '1.5rem'`
   - Journal: varies
   - Insights: `.insights-section` handles padding via CSS class
   After Plan 013, these should be CSS classes — but there may still be residual inconsistency.

4. **Empty states**: Different pages use different empty-state UX — some have icons, some have plain text, some have buttons to navigate away, some have nothing.

5. **Loading states**: Loading spinners are inconsistently styled across pages.

6. **Pomodoro timer capsule overflow**: The mode-tab container (`Work Focus`, `Short Break`, `Long Break`) has border-overflow issues with the active gradient button.

7. **Insights light-mode range toggle**: Date range tabs lack high-contrast active indicator in light mode (visual audit finding — partially covered by Plan 016, but specific range-toggle is covered here).

8. **Dashboard metric strip**: `.metric-card` items stretch with equal flex-grow, causing text wrapping on medium screens.

## Current state (after Plans 012-016 assumed DONE)

After the first 5 plans run, the remaining visual inconsistencies are:
- Goals.jsx header is still inline (until Plan 013 runs on it — but Plan 013 doesn't cover Goals)
- Journal.jsx header is inline
- Right-column section h2 headings in Goals, Pomodoro are inline-styled `1.25rem`
- Pomodoro mode-tab capsule overflow
- Dashboard metric card text wrapping
- Various empty state patterns

## Commands you will need

| Purpose | Command         | Expected on success  |
|---------|-----------------|----------------------|
| Build   | `npm run build` | exit 0, dist created |

## Scope

**In scope** (only files you may modify):
- `src/pages/Goals.jsx` — standardize page header and section headings
- `src/pages/Journal.jsx` — standardize page header and section headings
- `src/pages/Pomodoro.jsx` — fix mode-tab capsule overflow
- `src/pages/Dashboard.jsx` — fix metric card wrapping
- `src/styles/pages.css` — add utility rules and fix existing patterns
- `src/styles/components.css` — minor adjustments for timer tabs if needed

**Out of scope** (do NOT touch):
- `src/styles/base.css`
- Backend server files
- `src/context/`, `src/services/`

## Git workflow

- Branch: `advisor/017-visual-polish`
- Commit style: `style(ux): <description>`
- Do NOT push or open a PR

## Steps

### Step 1: Standardize page header in Goals.jsx

Open `src/pages/Goals.jsx`. The page header area (lines ~215-244):

```jsx
<div className="flex-between flex-wrap gap-4">
  <div>
    <h1 style={{ fontSize: 'var(--fs-h1)' }}>Goal Tree Planner</h1>
    <p style={{ color: 'var(--text-secondary)' }}>...</p>
  </div>
  <div className="glass-card reminder-status-pill">
```

Change the header to use standardized classes (available after Plan 013):
```jsx
<div className="page-header-row">
  <div className="page-header-block">
    <h1 className="page-title">Goal Tree Planner</h1>
    <p className="page-subtitle">Organize your life goals, outline weekly targets, and complete daily tasks.</p>
  </div>
  <div className="glass-card reminder-status-pill">
```

Add `.page-header-row` to pages.css if not already defined:
```css
.page-header-row {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  flex-wrap: wrap;
  gap: var(--space-md);
}
```

Find the section `<h2>` headings inside the goals grid right column (like "Your Goal Hierarchy", "Add Life Goal"):
```jsx
<h2 style={{ fontSize: '1.25rem', fontWeight: 700 }}>Your Goal Hierarchy</h2>
```
Change to:
```jsx
<h2 className="section-heading-sm">Your Goal Hierarchy</h2>
```

Add to pages.css:
```css
.section-heading-sm {
  font-size: var(--fs-h4);
  font-weight: 700;
  color: var(--text-primary);
  margin-bottom: var(--space-xs);
}
```

**Verify**: `npm run build` exits 0.

### Step 2: Standardize page header in Journal.jsx

Open `src/pages/Journal.jsx`. Find the page header (look for `<h1>` and the subtitle `<p>`). Replace inline font-size/color styles with `.page-title` and `.page-subtitle` classes.

Find right-column section headings like "Journal Prompts", "Entry List" — replace inline styles with `.section-heading-sm`.

**Verify**: `npm run build` exits 0.

### Step 3: Fix Pomodoro mode-tab capsule overflow

Open `src/pages/Pomodoro.jsx`. The mode-tabs container (line ~146):
```jsx
<div className="timer-mode-tabs" style={{ display: 'flex', gap: '0.4rem', background: 'var(--bg-surface)', padding: '0.35rem', borderRadius: 'var(--radius-full)', border: '1px solid var(--glass-border)' }}>
```

If Plan 013 already moved this to CSS (`.timer-mode-tabs` class), verify the CSS. If not, do it now.

The overflow issue is caused by the active tab button's gradient leaking outside the capsule radius. Fix in CSS:
- The `.timer-mode-tabs` container needs `overflow: hidden` to clip the active gradient:
```css
.timer-mode-tabs {
  display: flex;
  gap: 0.25rem;
  background: var(--bg-surface);
  padding: 0.3rem;
  border-radius: var(--radius-full);
  border: 1px solid var(--glass-border);
  overflow: hidden; /* ← prevents gradient bleed */
}
```

The individual tab buttons should use `var(--radius-full)` for their border-radius:
```css
.timer-mode-tabs .btn {
  border-radius: var(--radius-full);
  border: none;
  flex: 1;
  font-size: var(--fs-small);
  padding: 0.4rem 0.75rem;
}

.timer-mode-tabs .btn.is-active {
  background: var(--primary-gradient);
  color: var(--text-inverse);
}
```

Update the JSX to use `is-active` class toggling:
```jsx
className={`btn ${mode === tab.id ? 'is-active' : 'btn-ghost'}`}
```

Remove the inline `style={{...}}` from the tab button entirely.

**Verify**: `npm run build` exits 0. Check that clicking mode tabs shows no gradient overflow/bleed.

### Step 4: Fix Dashboard metric card text wrapping

Open `src/pages/Dashboard.jsx`. The metric strip (look for `.metric-card` or the stats row). The issue is equal `flex: 1` on all metric cards combined with varying label text lengths causes text wrapping on medium screens.

Add to pages.css:
```css
/* Fix metric card content overflow */
.metric-card {
  min-width: 0; /* allow flex shrinking */
}

.metric-card .metric-label {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: var(--fs-xs);
}

.metric-card .metric-value {
  white-space: nowrap;
}

@media (max-width: 640px) {
  .metric-strip {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
  }
}
```

Check the actual class names used in Dashboard.jsx for the metric strip elements — adapt the CSS selectors to match. If the class names are different, use those.

**Verify**: `npm run build` exits 0. Check Dashboard at 900px-wide viewport — metric strip should not wrap text.

### Step 5: Standardize empty states

Search all pages for empty state patterns:
- `grep -rn "empty\|no.*entries\|nothing.*yet\|length === 0" src/pages/` — find all conditional "empty" renders

Standardize them to use a shared empty state component or at minimum the same HTML structure. Create a consistent empty state pattern in pages.css:

```css
/* ── Standard Empty State ───────────────────────────────────── */
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: var(--space-2xl) var(--space-xl);
  text-align: center;
  gap: var(--space-md);
  color: var(--text-muted);
}

.empty-state svg {
  opacity: 0.5;
}

.empty-state p {
  font-size: var(--fs-body);
  color: var(--text-secondary);
  max-width: 280px;
  line-height: 1.6;
}
```

For each empty state found, replace ad-hoc padding/alignment styles with `className="empty-state"`.

Key locations:
- `Goals.jsx` — "No daily tasks" empty state
- `Gratitude.jsx` — "Your gratitude wall is empty" (already has `.gratitude-empty` class from Plan 013; keep that)
- `Journal.jsx` — empty journal sidebar
- `Insights.jsx` — "Check in a few times" empty messages

**Verify**: `npm run build` exits 0.

### Step 6: Improve Insights range toggle active state for light mode

This is a targeted fix (browser audit finding: range toggle tabs lack contrast in light mode).

Open `src/styles/pages.css`. Find `.range-toggle__btn.is-active` (added in Plan 014). If it uses `var(--primary-gradient)` as background, it should be fine in light mode. If it's barely visible due to low contrast, add a specific light-mode override at the end of the Plan 016 section or add here:

```css
/* Already in Plan 014 — verify it uses: */
.range-toggle__btn.is-active {
  background: var(--primary-gradient);
  color: var(--text-inverse); /* white text on teal button */
}
```

This should work in both light and dark mode. If it doesn't have enough contrast in light mode, add:
```css
[data-theme="light"] .range-toggle__btn.is-active {
  box-shadow: 0 2px 8px var(--primary-glow);
}
```

**Verify**: `npm run build` exits 0. Check Insights page in Light Mode — range toggle active tab should be clearly teal.

### Step 7: Final CSS cleanup — remove duplicate selectors

The CSS audit found duplicate class definitions across multiple files (`landing.css` and `pages.css`).
The most impactful ones to fix:

Search for these in both `pages.css` and `landing.css`:
- `.features-grid` — defined in both files with conflicting column counts
- `.assessment-progress` — defined in `components.css`, `pages.css`, AND `landing.css`
- `.assessment-question` — defined in `pages.css` AND `landing.css`

For each duplicate:
1. Identify which definition is used on which page/route
2. Keep the definition in the file that's logically correct (landing-specific styles in `landing.css`, app-specific in `pages.css`)
3. If a rule is truly shared, keep it in `components.css` and remove from the other files
4. Only remove a duplicate if you've confirmed the remaining definition covers the case

**Verify**: `npm run build` exits 0. Spot-check pages that use these classes still look correct.

## Test plan

Manual verification:
1. Goals page: Header uses `.page-title` class (not inline); section headings use `.section-heading-sm`
2. Pomodoro: Mode tabs switch without gradient overflow/bleed
3. Dashboard: Metric strip shows all metrics on one line at 900px width without wrapping
4. Insights in Light Mode: Range toggle has a clearly visible active state
5. Empty state elements across pages look consistent

## Done criteria

- [ ] `npm run build` exits 0
- [ ] `grep -n "fontSize.*'var(--fs-h1)'\|1\.25rem.*fontWeight.*700" src/pages/Goals.jsx src/pages/Journal.jsx` — no matches
- [ ] Pomodoro mode tabs have no gradient overflow (visual check)
- [ ] Dashboard metric strip doesn't wrap on 900px viewport (visual check)
- [ ] Empty states look consistent across Goals, Journal, Insights
- [ ] No duplicate `.features-grid` with conflicting column counts
- [ ] No files outside the in-scope list are modified
- [ ] `plans/README.md` status row updated to DONE

## STOP conditions

- Build fails — revert last change and report.
- Removing a duplicate CSS rule breaks a page (the surviving rule doesn't cover the same case) — revert and leave both; document why.
- Changing mode-tab JSX class logic breaks the timer tab switching behavior — revert Pomodoro changes and report.

## Maintenance notes

- `.section-heading-sm` and `.page-header-row` are new shared utility classes. Any future page/section using a sub-heading inside a card should use `.section-heading-sm`.
- `.empty-state` is a new shared empty state container. All new pages should use this for their empty/no-data states.
- The `.timer-mode-tabs` overflow fix is a pattern applicable to any segmented control (tab group) in the app.
- After all plans 012-017 complete, run one final visual audit pass across all pages in both Light and Dark mode to verify no regressions. Update this plan's maintenance notes with the final state.
