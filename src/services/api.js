// Centralised API client for eBondhu.
// Wraps fetch, injects the JWT, and handles 401/403 by clearing the local
// token so AuthContext can redirect the user back to /login.

const TOKEN_KEY = 'ebondhu_token';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

async function request(method, path, body, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };

  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(path, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined
  });

  if (res.status === 401 || res.status === 403) {
    clearToken();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('ebondhu-auth-unauthorized', { detail: { status: res.status } }));
    }
    const err = new Error('Authentication required');
    err.status = res.status;
    throw err;
  }

  if (!res.ok) {
    let payload = {};
    try { payload = await res.json(); } catch { /* non-json body */ }
    const err = new Error(payload.error || `Request failed: ${res.status}`);
    err.status = res.status;
    err.payload = payload;
    throw err;
  }

  if (res.status === 204) return null;
  return res.json();
}

export const api = {
  get:    (path)        => request('GET', path),
  post:   (path, body)  => request('POST', path, body),
  put:    (path, body)  => request('PUT', path, body),
  del:    (path)        => request('DELETE', path)
};
