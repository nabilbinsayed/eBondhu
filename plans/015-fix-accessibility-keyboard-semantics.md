# Plan 015: Fix keyboard accessibility and semantic HTML for interactive elements

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md`.
>
> **Drift check (run first)**: `git diff --stat 38ffafc..HEAD -- src/pages/Goals.jsx src/pages/Journal.jsx src/pages/Onboarding.jsx src/components/AppLayout.jsx src/components/MascotWidget.jsx src/components/DailyCheckin.jsx`
> On mismatch, treat as a STOP condition.

## Status

- **Priority**: P2
- **Effort**: M
- **Risk**: LOW
- **Depends on**: none
- **Category**: accessibility / ux
- **Planned at**: commit `38ffafc`, 2026-07-23

## Why this matters

Multiple interactive elements are implemented with plain `<div>` or `<h4>` tags with `onClick` handlers, 
rather than semantic `<button>` elements. This makes the app inaccessible to keyboard-only users (cannot 
Tab to focus, cannot press Enter/Space to activate) and screen reader users (no role, no state, no label).

Additionally several icon-only buttons are missing `aria-label` attributes, meaning screen readers announce 
them as "button" with no context.

### High-impact issues from audit

| Location | Issue |
|---|---|
| Goals.jsx:271 | `.goal-header` div with onClick — not keyboard navigable |
| Goals.jsx:306-308 | Weekly goal `<div>` with onClick — not keyboard navigable |
| Goals.jsx:285-291 | Delete buttons missing `aria-label` |
| Journal.jsx:325-330 | Journal list item `<div>` with onClick — not keyboard navigable |
| Journal.jsx:289-296 | Delete button missing `aria-label` |
| Onboarding.jsx:168-180 | Assessment option `<div>` with onClick — not semantic |
| AppLayout.jsx:64-71 | Theme toggle + logout buttons missing `aria-label` |
| AppLayout.jsx:126-137 | Mobile nav renders 7 items — overflow on small screens |
| MascotWidget.jsx:101 | Speech bubble `<div>` with onClick — not keyboard navigable |
| MascotWidget.jsx:105-112 | Mascot image wrapper `<div>` with onClick — not keyboard navigable |
| DailyCheckin.jsx:116-127 | Check-in buttons missing detailed `aria-label` |
| Dashboard.jsx:526 | Modal overlay `<div>` with onClick — cannot dismiss with keyboard |
| Dashboard.jsx:545-557 | Quick mood modal buttons missing `aria-label/aria-pressed` |

## Current state

### Code excerpts (verify before starting)

**Goals.jsx:271**
```jsx
<div className="goal-header" onClick={() => toggleExpand(lg.id)}>
```

**Goals.jsx:285-290**
```jsx
<button
  className="btn btn-secondary"
  style={{ padding: '0.3rem', borderRadius: '50%' }}
  onClick={(e) => handleDeleteGoal(lg.id, e)}
>
  <Trash2 size={14} style={{ color: 'var(--danger)' }} />
</button>
```

**AppLayout.jsx theme toggle (approx line 64)**
```jsx
<button onClick={toggleTheme}>
  {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
</button>
```

**Dashboard.jsx modal overlay (line 526)**
```jsx
<div className="modal-overlay" onClick={() => setQuickMoodOpen(false)}>
```

## Commands you will need

| Purpose | Command         | Expected on success  |
|---------|-----------------|----------------------|
| Build   | `npm run build` | exit 0, dist created |

## Scope

**In scope** (only files you may modify):
- `src/pages/Goals.jsx`
- `src/pages/Journal.jsx`
- `src/pages/Onboarding.jsx`
- `src/pages/Dashboard.jsx`
- `src/components/AppLayout.jsx`
- `src/components/MascotWidget.jsx`
- `src/components/DailyCheckin.jsx`
- `src/styles/components.css` — add `:focus-visible` styles for existing interactive elements

**Out of scope** (do NOT touch):
- `src/styles/base.css`
- `src/services/api.js`
- Backend server files

## Git workflow

- Branch: `advisor/015-fix-accessibility`
- Commit style: `fix(a11y): <description>`
- Do NOT push or open a PR

## Steps

### Step 1: Fix Goals.jsx interactive divs → buttons

Open `src/pages/Goals.jsx`.

**Life goal header** (line ~271):
Change:
```jsx
<div className="goal-header" onClick={() => toggleExpand(lg.id)}>
```
To:
```jsx
<button
  type="button"
  className="goal-header"
  onClick={() => toggleExpand(lg.id)}
  aria-expanded={isExpanded}
  aria-controls={`weekly-goals-${lg.id}`}
>
```

Add `id={`weekly-goals-${lg.id}`}` to the `<div className="weekly-goals-container">` that follows.

**Weekly goal header** (line ~306-308):
Change:
```jsx
<div
  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}
  onClick={() => toggleExpand(wg.id)}
>
```
To:
```jsx
<button
  type="button"
  className="weekly-goal-header"
  onClick={() => toggleExpand(wg.id)}
  aria-expanded={isWgExpanded}
  aria-controls={`daily-tasks-${wg.id}`}
>
```

Add `id={`daily-tasks-${wg.id}`}` to the `<div className="daily-tasks-container">`.

Add `.weekly-goal-header` CSS to `pages.css` (or reuse `.goal-header` styles):
```css
.weekly-goal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  width: 100%;
  cursor: pointer;
  background: none;
  border: none;
  text-align: left;
  padding: 0.4rem var(--space-sm);
  border-radius: var(--radius-sm);
  transition: background var(--transition-fast);
}
.weekly-goal-header:hover { background: var(--glass-light); }
```

**Delete buttons** — add `aria-label` to each:
- Life goal delete: `aria-label={`Delete life goal: ${lg.title}`}`
- Weekly goal delete: `aria-label={`Delete weekly target: ${wg.title}`}`
- Daily task delete: `aria-label={`Delete daily task: ${task.title}`}`

Also add `type="button"` to the task delete button (line ~357) which currently has no type attribute.

**Verify**: `npm run build` exits 0. Tab through the Goals page in the browser — all goal headers should be focusable and activatable with Enter.

### Step 2: Fix Journal.jsx interactive div → button

Open `src/pages/Journal.jsx`. Find the journal list item (look for `journal-list-item` className around line 325):

Change from:
```jsx
<div className={`journal-list-item ${selectedId === entry.id ? 'is-active' : ''}`} onClick={() => handleSelectEntry(entry)}>
```
To:
```jsx
<button
  type="button"
  className={`journal-list-item ${selectedId === entry.id ? 'is-active' : ''}`}
  onClick={() => handleSelectEntry(entry)}
  aria-current={selectedId === entry.id ? 'true' : undefined}
>
```

Find the delete button (look for a `<button>` with `<Trash2>` icon around line 289). Add:
```jsx
aria-label={`Delete journal entry from ${/* format the date */}`}
```
Use the formatted date string from the nearby `entry` object.

**Verify**: `npm run build` exits 0. Tab through journal list in browser — entries should be keyboard-selectable.

### Step 3: Fix Onboarding.jsx assessment options → buttons or radio inputs

Open `src/pages/Onboarding.jsx`. Find assessment option divs (lines ~168-180, 308-319):

Change each `<div className="assessment-option ...">` to:
```jsx
<button
  type="button"
  className={`assessment-option ${answer === val ? 'is-selected' : ''}`}
  onClick={() => handleAnswer(val)}
  aria-pressed={answer === val}
>
```

Alternatively, if the options represent a scale/radio selection, convert to `<label>` + `<input type="radio">` (wrapped in a visually styled container). The button approach is simpler and retains existing CSS.

**Verify**: `npm run build` exits 0.

### Step 4: Fix AppLayout.jsx aria-labels and mobile nav overflow

Open `src/components/AppLayout.jsx`.

**Theme toggle button** (line ~64): Add `aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}`.

**Logout button** (line ~71): Add `aria-label="Log out"`.

**Mobile bottom navbar overflow** (lines ~126-137):
Currently all 7 nav items render in the mobile bottom bar. Limit to 5 primary items:
- Identify the `navItems` array (likely defined near the top of `AppLayout.jsx`).
- Define a separate `mobileNavItems` array with the top 5 most important routes (e.g. Dashboard, Goals, Journal, Pomodoro, Insights).
- Use `mobileNavItems` in the mobile bottom nav render instead of the full `navItems`.
- The full `navItems` still renders in the desktop sidebar.

Example:
```jsx
const mobileNavItems = navItems.slice(0, 5); // or hand-pick by route key
```

**Verify**: `npm run build` exits 0. On a narrow window (< 768px), mobile nav should show 5 items comfortably without overflow.

### Step 5: Fix MascotWidget.jsx interactive divs → buttons

Open `src/components/MascotWidget.jsx`.

**Speech bubble** (line ~101):
Change:
```jsx
<div className="mascot-speech-bubble" onClick={() => setSpeech(null)}>
```
To:
```jsx
<button
  type="button"
  className="mascot-speech-bubble"
  onClick={() => setSpeech(null)}
  aria-label="Dismiss tip"
>
```

**Mascot image wrapper** (line ~105-112):
Change:
```jsx
<div className="mascot-img-wrapper" onClick={handleMascotClick} title="Click Bondhu for a tip!">
```
To:
```jsx
<button
  type="button"
  className="mascot-img-wrapper"
  onClick={handleMascotClick}
  aria-label="Get a wellness tip from Bondhu"
>
```

Also open `src/styles/components.css` and update `.mascot-speech-bubble` and `.mascot-img-wrapper` to remove any default button styling side effects:
```css
/* Ensure button-reset for mascot elements */
.mascot-speech-bubble,
.mascot-img-wrapper {
  appearance: none;
  -webkit-appearance: none;
  border: none;
  background: none; /* override or keep existing bg */
  padding: 0;
  cursor: pointer;
}
```
Be careful not to remove the existing visual styles; only add these resets where they won't conflict.

**Verify**: `npm run build` exits 0.

### Step 6: Fix DailyCheckin.jsx button aria-labels

Open `src/components/DailyCheckin.jsx`. Find the answer buttons (lines ~116-127):

Add detailed `aria-label` to each option button. The label should include both the option value and the question context. Read the current question from the component state/prop and include it:

```jsx
aria-label={`${c.label} — for: ${q.text}`}
```

Where `c` is the choice and `q` is the current question.

**Verify**: `npm run build` exits 0.

### Step 7: Fix Dashboard.jsx modal overlay and mood buttons

Open `src/pages/Dashboard.jsx`.

**Modal overlay** (line ~526):
Change:
```jsx
<div className="modal-overlay" onClick={() => setQuickMoodOpen(false)}>
```
To:
```jsx
<div
  className="modal-overlay"
  onClick={() => setQuickMoodOpen(false)}
  role="button"
  tabIndex={-1}
  aria-label="Close mood check-in"
  onKeyDown={(e) => e.key === 'Escape' && setQuickMoodOpen(false)}
>
```
Also add an `useEffect` that listens for Escape key to close the modal globally:
```jsx
useEffect(() => {
  if (!quickMoodOpen) return;
  const handler = (e) => { if (e.key === 'Escape') setQuickMoodOpen(false); };
  window.addEventListener('keydown', handler);
  return () => window.removeEventListener('keydown', handler);
}, [quickMoodOpen]);
```

**Quick mood modal buttons** (lines ~545-557): Add `aria-label` and `aria-pressed`:
```jsx
aria-label={`${m.label} — ${m.cat}`}
aria-pressed={selectedMood === m.score}
```

### Step 8: Add focus-visible styles

Open `src/styles/components.css`. At the end, append:

```css
/* ── Focus-Visible Ring (keyboard navigation) ────────────────── */
.goal-header:focus-visible,
.weekly-goal-header:focus-visible,
.journal-list-item:focus-visible,
.mascot-speech-bubble:focus-visible,
.mascot-img-wrapper:focus-visible,
.assessment-option:focus-visible,
.mood-tile:focus-visible,
.range-toggle__btn:focus-visible,
.sidebar-link:focus-visible,
.mobile-nav-link:focus-visible {
  outline: 2px solid var(--primary-400);
  outline-offset: 2px;
}

/* Remove focus ring for mouse users */
.goal-header:focus:not(:focus-visible),
.journal-list-item:focus:not(:focus-visible) {
  outline: none;
}
```

**Verify**: `npm run build` exits 0. Tab through the page in browser — focus rings should appear on all interactive elements.

## Test plan

Manual verification:
1. Open Chrome DevTools → Accessibility tab on each page
2. Use Tab key to navigate through Goals, Journal, Dashboard pages — every interactive element should be reachable and activatable
3. Press Escape inside the Quick Mood modal — it should close
4. Check mobile viewport (< 480px) — mobile bottom nav should show only 5 items without overflow
5. Check screen reader announcement on Goals delete buttons (use Chrome/Edge TTS or NVDA)

## Done criteria

- [ ] `npm run build` exits 0
- [ ] `grep -n "onClick.*div\|div.*onClick" src/pages/Goals.jsx src/pages/Journal.jsx src/pages/Dashboard.jsx` — only non-interactive wrapper divs (not trigger divs)
- [ ] Mobile nav renders ≤ 5 items (check `AppLayout.jsx`)
- [ ] All Trash2 icon buttons have `aria-label` attributes
- [ ] Dashboard modal has Escape key handler
- [ ] No files outside the in-scope list are modified
- [ ] `plans/README.md` status row updated to DONE

## STOP conditions

- Build fails after any step — revert and report.
- Changing `<div>` to `<button>` breaks a CSS rule that targets the div specifically (e.g., `.parent > div`). Add a `.goal-header` CSS rule to `components.css` or `pages.css` to compensate.
- The Onboarding `assessment-option` divs have CSS that relies on div element selector — check and update selector to class-based if needed.

## Maintenance notes

- The Escape key handler pattern added to Dashboard.jsx should be used for ANY future modal/dialog implementation.
- When adding new interactive elements to the app, always use `<button type="button">` (not `<div onClick>`) and always include `aria-label` when the label isn't provided by visible text.
- The `:focus-visible` approach (as opposed to `:focus`) is modern best practice — it only shows focus rings for keyboard users, not mouse clicks.
