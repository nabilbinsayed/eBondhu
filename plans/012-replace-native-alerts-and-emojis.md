# Plan 012: Replace native `alert()` calls with in-app toasts and raw emojis with Lucide SVG icons

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md`.
>
> **Drift check (run first)**: `git diff --stat 38ffafc..HEAD -- src/pages/Pomodoro.jsx src/pages/Meditation.jsx src/pages/Dashboard.jsx src/pages/Journal.jsx src/pages/Gratitude.jsx src/pages/Insights.jsx src/components/DailyCheckin.jsx`
> If any in-scope file changed since this plan was written, compare the
> "Current state" excerpts before proceeding; on a mismatch, treat it as a STOP condition.

## Status

- **Priority**: P1
- **Effort**: M
- **Risk**: LOW
- **Depends on**: none
- **Category**: tech-debt / ux
- **Planned at**: commit `38ffafc`, 2026-07-23

## Why this matters

The app fires native browser `alert()` popups in Pomodoro.jsx (lines 75, 79) and Meditation.jsx (line 97)
when timers complete. These OS-level popups:
- Shatter the glassmorphism aesthetic with a harsh grey system dialog
- Block JavaScript execution until dismissed
- At the end of a meditation session — this is especially jarring

Additionally, raw Unicode emojis are used throughout as UI icons (Dashboard mood tiles, Journal prompts/mood
selector, DailyCheckin answer choices, Gratitude save message, Insights streak badge). These render
differently across Windows/macOS/Android, break visual consistency, and cannot be themed or sized reliably.

## Current state

### Files and key locations

- `src/pages/Pomodoro.jsx:75,79` — `alert()` calls with emoji in strings
- `src/pages/Meditation.jsx:97` — `alert()` call with emoji
- `src/pages/Dashboard.jsx:44-50` — `MOOD_OPTIONS` array has `emoji` field rendered at lines 358, 554
- `src/pages/Journal.jsx:30-35` — `prompts` array; lines 38-44 `moodsList` with emoji; initial mood state `'😊 Neutral'` at line 15
- `src/pages/Gratitude.jsx:68` — save message string contains `💚`
- `src/pages/Insights.jsx:157` — `🔥` emoji; line 202 `{card.icon || '✦'}` raw Unicode fallback
- `src/components/DailyCheckin.jsx:15-21` — `ANSWER_CHOICES` with emoji labels

### Code excerpts (verify these before starting)

**Pomodoro.jsx:75**
```jsx
alert("Great focus! Time for a short break. 🫖");
```

**Meditation.jsx:97**
```jsx
alert("Meditation session complete. Peace is inside you. 💚");
```

**Dashboard.jsx:44-50**
```jsx
const MOOD_OPTIONS = [
  { score: 2,  label: 'Sad',      emoji: '😢', cat: 'Critical',        tone: 'critical' },
  { score: 6,  label: 'Stressed', emoji: '🙁', cat: 'Needs Attention',  tone: 'low' },
  { score: 10, label: 'Neutral',  emoji: '😐', cat: 'Managing',         tone: 'neutral' },
  { score: 14, label: 'Content',  emoji: '😊', cat: 'Doing Well',       tone: 'good' },
  { score: 19, label: 'Happy',    emoji: '😁', cat: 'Thriving',         tone: 'great' },
];
```

**Insights.jsx:157**
```jsx
<p className="muted">🔥 {goals.streakDays}-day completion streak</p>
```

### Repo conventions

- Lucide React icons are already used everywhere; all icon imports come from `'lucide-react'`.
- CSS classes use `var(--primary-gradient)` token system defined in `src/styles/base.css`.
- Existing notification exemplar: `.reminder-pill` in `src/styles/pages.css`, Dashboard.jsx lines 461-468.

## Commands you will need

| Purpose | Command             | Expected on success  |
|---------|---------------------|----------------------|
| Build   | `npm run build`     | exit 0, dist created |
| Dev     | `npm run dev`       | Vite starts on :5173 |

## Scope

**In scope** (only files you may modify):
- `src/components/Toast.jsx` — CREATE new file
- `src/styles/components.css` — APPEND toast CSS at end
- `src/pages/Pomodoro.jsx`
- `src/pages/Meditation.jsx`
- `src/pages/Dashboard.jsx`
- `src/pages/Journal.jsx`
- `src/pages/Gratitude.jsx`
- `src/pages/Insights.jsx`
- `src/components/DailyCheckin.jsx`

**Out of scope** (do NOT touch):
- `src/context/` — no state changes needed
- `src/services/api.js` — no backend changes
- `src/styles/base.css` — do not add component CSS here

## Git workflow

- Branch: `advisor/012-replace-alerts-and-emojis`
- Commit style: `fix(ux): <description>` (match `git log --oneline -5`)
- Do NOT push or open a PR

## Steps

### Step 1: Create lightweight Toast component

Create `src/components/Toast.jsx`:

```jsx
/**
 * Toast.jsx — Lightweight, auto-dismissing in-app notification.
 * Usage:
 *   const [toast, setToast] = useState(null);
 *   <Toast message={toast} onClose={() => setToast(null)} />
 *   setToast({ text: 'Done!', tone: 'success' }); // tone: 'success' | 'info' | 'warning'
 */
import { useEffect } from 'react';
import { CheckCircle2, Info, AlertTriangle, X } from 'lucide-react';

const ICONS = {
  success: <CheckCircle2  size={18} aria-hidden="true" />,
  info:    <Info          size={18} aria-hidden="true" />,
  warning: <AlertTriangle size={18} aria-hidden="true" />,
};

export function Toast({ message, onClose, durationMs = 4000 }) {
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(onClose, durationMs);
    return () => clearTimeout(t);
  }, [message, onClose, durationMs]);

  if (!message) return null;
  const tone = message.tone || 'success';

  return (
    <div
      className={`app-toast app-toast--${tone}`}
      role="status"
      aria-live="polite"
      aria-atomic="true"
    >
      <span className="app-toast__icon">{ICONS[tone]}</span>
      <span className="app-toast__text">{message.text}</span>
      <button
        type="button"
        className="app-toast__close"
        onClick={onClose}
        aria-label="Dismiss notification"
      >
        <X size={14} />
      </button>
    </div>
  );
}

export default Toast;
```

**Verify**: `src/components/Toast.jsx` exists and contains `app-toast`.

### Step 2: Add Toast CSS to components.css

Append this block to the END of `src/styles/components.css`:

```css
/* ── In-App Toast Notification ────────────────────────────── */
.app-toast {
  position: fixed;
  bottom: calc(var(--mobile-nav-height) + var(--space-md));
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  padding: 0.75rem 1.25rem;
  border-radius: var(--radius-full);
  font-size: var(--fs-small);
  font-weight: 600;
  white-space: nowrap;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.25);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 1px solid var(--glass-border);
  z-index: calc(var(--z-modal) + 10);
  animation: fadeInUp 0.3s var(--ease-out) forwards;
}

@media (min-width: 769px) {
  .app-toast {
    bottom: var(--space-xl);
    left: calc(var(--sidebar-width) + var(--space-xl));
    transform: none;
  }
}

.app-toast--success { background: rgba(34, 197, 94, 0.15); border-color: rgba(34, 197, 94, 0.3); color: var(--success); }
.app-toast--info    { background: var(--primary-gradient-soft); border-color: var(--glass-border-hover); color: var(--primary-400); }
.app-toast--warning { background: rgba(245, 158, 11, 0.15); border-color: rgba(245, 158, 11, 0.3); color: var(--accent-400); }

.app-toast__icon { display: flex; align-items: center; }
.app-toast__close {
  margin-left: var(--space-sm);
  background: none;
  border: none;
  cursor: pointer;
  opacity: 0.6;
  display: flex;
  align-items: center;
  transition: opacity var(--transition-fast);
}
.app-toast__close:hover { opacity: 1; }
```

**Verify**: `npm run build` exits 0.

### Step 3: Replace alert() in Pomodoro.jsx

Open `src/pages/Pomodoro.jsx`:
1. Add `import Toast from '../components/Toast';` with other imports.
2. Add `const [toast, setToast] = useState(null);` near other useState declarations.
3. Line 75: change `alert("Great focus! Time for a short break. 🫖");` to `setToast({ text: 'Great focus! Time for a short break.', tone: 'info' });`
4. Line 79: change `alert("Break is over. Ready to focus again? 🔥");` to `setToast({ text: 'Break is over. Ready to focus again?', tone: 'warning' });`
5. Add `<Toast message={toast} onClose={() => setToast(null)} />` just before the final `</div>` in the return.

**Verify**: `grep -n "alert(" src/pages/Pomodoro.jsx` — no matches. `npm run build` exits 0.

### Step 4: Replace alert() in Meditation.jsx

Open `src/pages/Meditation.jsx`:
1. Add `import Toast from '../components/Toast';`
2. Add `const [toast, setToast] = useState(null);` (useState already imported)
3. Line 97: change `alert("Meditation session complete. Peace is inside you. 💚");` to `setToast({ text: 'Meditation complete. Peace is inside you.', tone: 'success' });`
4. Add `<Toast message={toast} onClose={() => setToast(null)} />` before the closing `</div>`.

**Verify**: `grep -n "alert(" src/pages/Meditation.jsx` — no matches. `npm run build` exits 0.

### Step 5: Replace raw emoji icons in Dashboard.jsx mood tiles

Open `src/pages/Dashboard.jsx`:
1. Add `Frown, Angry, Meh, Smile, Laugh` to the lucide-react import.
2. Replace the `emoji` field in `MOOD_OPTIONS` with an `icon` field using Lucide components:

```jsx
const MOOD_OPTIONS = [
  { score: 2,  label: 'Sad',      icon: <Frown  size={24} />, cat: 'Critical',        tone: 'critical' },
  { score: 6,  label: 'Stressed', icon: <Angry  size={24} />, cat: 'Needs Attention',  tone: 'low'      },
  { score: 10, label: 'Neutral',  icon: <Meh    size={24} />, cat: 'Managing',         tone: 'neutral'  },
  { score: 14, label: 'Content',  icon: <Smile  size={24} />, cat: 'Doing Well',       tone: 'good'     },
  { score: 19, label: 'Happy',    icon: <Laugh  size={24} />, cat: 'Thriving',         tone: 'great'    },
];
```

3. Find all occurrences of `{m.emoji}` (lines ~358 and ~554) and change to `{m.icon}`.

**Verify**: `grep -n "m\.emoji" src/pages/Dashboard.jsx` — no matches. `npm run build` exits 0.

### Step 6: Remove emoji from Journal.jsx prompts and mood list

Open `src/pages/Journal.jsx`:

**Prompts** (lines 30-35): Remove trailing emoji characters from each string. Example:
- `"What made you smile today, even if it was something small? 🌸"` → `"What made you smile today, even if it was something small?"`
- Apply to all 6 prompts.

**moodsList** (lines 38-44): Remove emoji prefix from each label. The stored value in DB is the full mood string. To avoid breaking existing DB entries, keep the labels the same text but remove the emoji prefix:
- Change `{ emoji: '😁', label: 'Happy' }` objects — if the emoji is used in a `<select>` value, ensure the `value` attribute uses the text-only label:
  ```jsx
  const moodsList = [
    { label: 'Happy'   },
    { label: 'Neutral' },
    { label: 'Calm'    },
    { label: 'Stressed'},
    { label: 'Sad'     },
    { label: 'Tired'   },
  ];
  ```
- Update the initial `mood` state from `'😊 Neutral'` to `'Neutral'` (line 15).
- Update the `setMood('😊 Neutral')` in `handleNewEntry` (line 59) to `setMood('Neutral')`.

> STOP: Before changing mood labels, run `grep -rn "emoji" server/` to check if the emoji values are validated server-side. If found, do not change them and report back.

**Verify**: `grep -n "🌸\|🧗\|🍃\|💌\|🧘\|💚\|😁\|😊\|😌\|🙁\|😢\|😴" src/pages/Journal.jsx` — no matches. `npm run build` exits 0.

### Step 7: Remove emoji from Gratitude.jsx

Open `src/pages/Gratitude.jsx`. Change line 68:
- From: `setSaveMessage('Saved successfully! Keep focusing on the positives. 💚');`
- To: `setSaveMessage('Saved! Keep focusing on the positives.');`

**Verify**: `grep -n "💚" src/pages/Gratitude.jsx` — no matches.

### Step 8: Replace emojis in Insights.jsx

Open `src/pages/Insights.jsx`:
1. Add `Flame, Sparkles` to lucide-react import.
2. Line 157: `<p className="muted">🔥 {goals.streakDays}-day completion streak</p>` → `<p className="muted"><Flame size={14} aria-hidden="true" /> {goals.streakDays}-day completion streak</p>`
3. Line 202: `{card.icon || '✦'}` → `{card.icon ? card.icon : <Sparkles size={16} />}`

**Verify**: `grep -n "🔥\|✦" src/pages/Insights.jsx` — no matches. `npm run build` exits 0.

### Step 9: Replace emoji in DailyCheckin.jsx

Open `src/components/DailyCheckin.jsx`. Find the `ANSWER_CHOICES` constant (lines ~15-21). Change the label field to text strings without emoji. Verify the `value` field (numeric) is NOT changed — only the display label. Ensure each button that renders these choices still has a readable accessible label.

**Verify**: `grep -n "😢\|🙁\|😐\|😊\|😁" src/components/DailyCheckin.jsx` — no matches. `npm run build` exits 0.

## Test plan

Manual — no automated test infrastructure. Verify:
1. Start `npm run dev`, log in, go to Pomodoro. Click Skip. Verify an in-app toast appears (not browser alert).
2. Go to Meditation, start session, click Skip to fast-forward. Verify green success toast.
3. Dashboard: mood tiles show Lucide SVG icons instead of emoji.
4. Journal: mood dropdown shows text-only options.
5. Gratitude: save message is emoji-free.
6. Insights: streak shows a Flame icon.

## Done criteria

- [ ] `npm run build` exits 0
- [ ] `grep -rn "alert(" src/pages/Pomodoro.jsx src/pages/Meditation.jsx` — no matches
- [ ] `grep -rn "🔥\|💚\|😢\|🙁\|😐\|😊\|😁\|😴\|😌\|🌸\|🧗\|🍃\|💌\|🧘\|✦\|🫖" src/` — no matches
- [ ] `src/components/Toast.jsx` exists with `app-toast` CSS class
- [ ] No files outside the in-scope list are modified
- [ ] `plans/README.md` status row updated to DONE

## STOP conditions

- Code at cited locations doesn't match the excerpts (drift occurred).
- `npm run build` fails after any step.
- `grep -rn "😁\|😊\|😌" server/` returns matches (emoji validated server-side for journal mood).
- `ANSWER_CHOICES` sends its `label` (not `value`) to the API — changing labels would break stored data.

## Maintenance notes

- The Toast component is lightweight. For stacked toasts or persistence, extend or replace with `react-hot-toast`.
- Old journal entries in the DB still contain emoji mood strings (`'😊 Neutral'`). These will display as raw strings from the DB. A separate DB migration plan can clean them up if desired.
- The `insight-card` icon field comes from the server. If the server sends emoji, the fallback to `<Sparkles>` only fires when `card.icon` is falsy. A server-side cleanup plan should align the API.
