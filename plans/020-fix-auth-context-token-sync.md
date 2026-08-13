# Plan 020: Fix Event-Driven Token Expiration and Auth State Synchronization in AuthContext

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving to the next step. If anything in the "STOP conditions" section occurs, stop and report — do not improvise. When done, update the status row for this plan in `plans/README.md`.
>
> **Drift check (run first)**: `git diff --stat eeffb7c..HEAD -- src/services/api.js src/context/AuthContext.jsx`
> If any in-scope file changed since this plan was written, compare the "Current state" excerpts against the live code before proceeding; on a mismatch, treat it as a STOP condition.

## Status

- **Priority**: P1
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: bug / correctness
- **Planned at**: commit `eeffb7c`, 2026-08-13

## Why this matters

When an API call returns HTTP 401 or 403 (e.g. when a JWT token expires after 7 days), `src/services/api.js` calls `clearToken()`, which removes `ebondhu_token` from `localStorage`. However, `AuthContext` state retains `token` and `user` in React memory because `AuthContext` has no direct listener on `api.js` token clearance. The user remains stuck in the dashboard with broken background fetches until a hard browser refresh. Broadcasting a custom window event on 401/403 lets `AuthContext` immediately update React state (`setUser(null)`, `setToken(null)`), cleanly redirecting the user to `/login`.

## Current state

In `src/services/api.js:30-35`:
```javascript
if (res.status === 401 || res.status === 403) {
  clearToken();
  const err = new Error('Authentication required');
  err.status = res.status;
  throw err;
}
```

In `src/context/AuthContext.jsx:14-40`:
`AuthContext` only reads token on initial mount or when `token` state changes via `login()` / `logout()`. It does not listen for background 401/403 token clearance.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Build | `npx vite build` | exit 0 |
| Lint | `npm run lint` | exit 0 |

## Scope

**In scope**:
- `src/services/api.js`
- `src/context/AuthContext.jsx`

**Out of scope**:
- Server route authentication logic

## Steps

### Step 1: Emit custom `ebondhu-auth-unauthorized` event in `src/services/api.js`

Update `src/services/api.js`:

```javascript
if (res.status === 401 || res.status === 403) {
  clearToken();
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('ebondhu-auth-unauthorized', { detail: { status: res.status } }));
  }
  const err = new Error('Authentication required');
  err.status = res.status;
  throw err;
}
```

### Step 2: Listen for `ebondhu-auth-unauthorized` in `AuthContext.jsx`

In `src/context/AuthContext.jsx`:
Add a `useEffect` listener to handle unauthorized event:

```javascript
useEffect(() => {
  const handleUnauthorized = () => {
    setToken(null);
    setUser(null);
  };
  window.addEventListener('ebondhu-auth-unauthorized', handleUnauthorized);
  return () => window.removeEventListener('ebondhu-auth-unauthorized', handleUnauthorized);
}, []);
```

**Verify**: `npx vite build` → exit 0.

## Test plan

- Test simulating a 401 response from any API route triggers `ebondhu-auth-unauthorized`, clearing `AuthContext` state and redirecting user to `/login`.

## Done criteria

- [ ] `AuthContext` reacts immediately to 401/403 API responses by clearing `user` and `token` state.
- [ ] `npx vite build` passes.
- [ ] `plans/README.md` status updated to DONE.

## STOP conditions

- If clearing state causes infinite loops during initial login attempt, ensure login error handlers catch exceptions properly.
