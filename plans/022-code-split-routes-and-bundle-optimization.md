# Plan 022: Implement Route Code-Splitting and Lazy Loading for Client Bundle Optimization

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving to the next step. If anything in the "STOP conditions" section occurs, stop and report — do not improvise. When done, update the status row for this plan in `plans/README.md`.
>
> **Drift check (run first)**: `git diff --stat eeffb7c..HEAD -- src/App.jsx`
> If any in-scope file changed since this plan was written, compare the "Current state" excerpts against the live code before proceeding; on a mismatch, treat it as a STOP condition.

## Status

- **Priority**: P2
- **Effort**: M
- **Risk**: LOW
- **Depends on**: none
- **Category**: perf
- **Planned at**: commit `eeffb7c`, 2026-08-13

## Why this matters

Currently, `src/App.jsx` imports all 13 page components synchronously at top-level. The production Vite build emits a single giant JS chunk (`dist/assets/index-*.js`) of 883 KB minified. Users downloading the app must download code for heavy pages like `Journal.jsx` (which imports PDF/Markdown export utilities), `Insights.jsx` (which imports Chart.js / canvas), and `Soundscapes.jsx` (audio engines) even when visiting only the Landing or Dashboard page. Lazy-loading routes with `React.lazy()` and `<Suspense>` splits the code into smaller chunks, dramatically improving initial page load time and perceived performance.

## Current state

In `src/App.jsx:12-24`:
```javascript
import Landing from './pages/Landing';
import Login from './pages/Login';
import Onboarding from './pages/Onboarding';
import Dashboard from './pages/Dashboard';
import Goals from './pages/Goals';
import Journal from './pages/Journal';
import Tools from './pages/Tools';
import Pomodoro from './pages/Pomodoro';
import Meditation from './pages/Meditation';
import Breathing from './pages/Breathing';
import Soundscapes from './pages/Soundscapes';
import Insights from './pages/Insights';
import Assessment from './pages/Assessment';
```

Vite build output warning:
```
(!) Some chunks are larger than 500 kB after minification.
dist/assets/index-vbN9gVb8.js 883.22 kB
```

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Build | `npx vite build` | exit 0, multiple smaller chunks created, main index chunk < 300kB |
| Lint | `npm run lint` | exit 0 |

## Scope

**In scope**:
- `src/App.jsx`
- `src/components/PageLoader.jsx` (new fallback UI)

**Out of scope**:
- Internal page logic or sub-component code

## Steps

### Step 1: Create a lightweight fallback loading component `PageLoader.jsx`

Create `src/components/PageLoader.jsx`:

```jsx
export function PageLoader() {
  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: '60vh',
      width: '100%'
    }}>
      <div className="spinner" style={{
        width: '36px',
        height: '36px',
        border: '3px solid var(--glass-border)',
        borderTopColor: 'var(--primary-500)',
        borderRadius: '50%',
        animation: 'spin 0.8s linear infinite'
      }} />
    </div>
  );
}
export default PageLoader;
```

### Step 2: Convert synchronous page imports to `React.lazy()` in `App.jsx`

In `src/App.jsx`:
```javascript
import { lazy, Suspense } from 'react';
import { PageLoader } from './components/PageLoader';

// Dynamic lazy imports
const Landing = lazy(() => import('./pages/Landing'));
const Login = lazy(() => import('./pages/Login'));
const Onboarding = lazy(() => import('./pages/Onboarding'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Goals = lazy(() => import('./pages/Goals'));
const Journal = lazy(() => import('./pages/Journal'));
const Tools = lazy(() => import('./pages/Tools'));
const Pomodoro = lazy(() => import('./pages/Pomodoro'));
const Meditation = lazy(() => import('./pages/Meditation'));
const Breathing = lazy(() => import('./pages/Breathing'));
const Soundscapes = lazy(() => import('./pages/Soundscapes'));
const Insights = lazy(() => import('./pages/Insights'));
const Assessment = lazy(() => import('./pages/Assessment'));
```

Wrap `<Routes>` inside `<Suspense fallback={<PageLoader />}>`:

```jsx
<Suspense fallback={<PageLoader />}>
  <Routes>
    ...
  </Routes>
</Suspense>
```

### Step 3: Run Vite build and verify chunk size reduction

Run `npx vite build`.

**Verify**: `npx vite build` → exit 0, index chunk size reduced below 500kB.

## Test plan

- Test navigating between Dashboard, Journal, Pomodoro, and Insights. Each route loads asynchronously with a brief smooth spinner fallback if chunk is not preloaded.

## Done criteria

- [ ] All 13 page components converted to `lazy()`.
- [ ] `<Suspense>` boundary wraps application routes.
- [ ] Production build chunk warning resolved or main chunk under 300 kB.
- [ ] `npx vite build` passes cleanly.
- [ ] `plans/README.md` status updated to DONE.

## STOP conditions

- If lazy loading breaks default exports on any page, ensure all page files export `default`.
