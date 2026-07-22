# Plan 011: Fix Dashboard ReferenceError

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md` — unless a reviewer dispatched you and told you they
> maintain the index.
>
> **Drift check (run first)**: `git diff --stat 93b9185..HEAD -- src/pages/Dashboard.jsx`
> If any in-scope file changed since this plan was written, compare the
> "Current state" excerpts against the live code before proceeding; on a
> mismatch, treat it as a STOP condition.

## Status

- **Priority**: P1
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: bug
- **Planned at**: commit `93b9185`, 2026-07-23

## Why this matters

There is a critical bug in `Dashboard.jsx`. Line 481 attempts to render an error state by referencing a variable `tasksError`, which is never declared in the component. If the tasks fetch fails, the app will completely crash with a `ReferenceError` instead of showing a graceful fallback.

## Current state

- `src/pages/Dashboard.jsx` at line 481:
```jsx
{tasksError ? (
  <div className="task-empty" style={{ border: '1px solid var(--danger-500)' }}>
    <p style={{ color: 'var(--danger-500)', fontWeight: 600 }}>Failed to load tasks</p>
    <button onClick={fetchTasks} className="btn-tertiary" style={{ marginTop: '1rem' }}>Retry</button>
  </div>
) : ...}
```
`tasksError` is not defined anywhere in the component state.

## Commands you will need

| Purpose   | Command                  | Expected on success |
|-----------|--------------------------|---------------------|
| Lint      | `npm run lint`           | exit 0              |

## Scope

**In scope**:
- `src/pages/Dashboard.jsx`

## Git workflow

- Branch: `advisor/011-fix-dashboard-error`
- Commit message: `fix(dashboard): add missing tasksError state`

## Steps

### Step 1: Declare `tasksError` state
At the top of the component (around line 75), add `const [tasksError, setTasksError] = useState(false);`

### Step 2: Update `fetchTasks` to set the error state
In the `fetchTasks` function, `setTasksError(false)` at the start, and `setTasksError(true)` in the `catch` block.

**Verify**: `npm run lint` → passes.

## Test plan

- Open `/dashboard` and verify no crashes occur. Temporarily block the network request to ensure the error state renders correctly.

## Done criteria

- [ ] `tasksError` is properly declared and managed in state.
- [ ] `npm run lint` exits 0.
- [ ] `plans/README.md` status row updated.

## STOP conditions

- If `tasksError` is already being passed as a prop from a parent context, STOP and report.
