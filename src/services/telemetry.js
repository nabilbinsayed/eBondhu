// Client-side telemetry: fire-and-forget wrapper around /api/events.
// Never throws; a telemetry failure must not break the action it tracks.
//
// We keep a small in-memory cache of the last event id so callers can pass
// it to a follow-up event (e.g. pomodoro_start → pomodoro_end).

import { api, getToken } from './api';

const lastEventId = new Map();
let sessionId = null;

function ensureSessionId() {
  if (!sessionId) {
    // Random 12-char session id. We don't persist — the server already
    // tracks per-user history.
    sessionId = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  }
  return sessionId;
}

export async function trackEvent(eventType, payload = {}, { source = 'web' } = {}) {
  if (!getToken()) return null;
  try {
    const body = {
      eventType,
      source,
      client_ts: new Date().toISOString(),
      session_id: ensureSessionId(),
      ...payload
    };
    const data = await api.post('/api/events', body);
    if (data && data.id != null) {
      lastEventId.set(eventType, data.id);
    }
    return data ? data.id : null;
  } catch {
    // Swallow — telemetry is best-effort.
    return null;
  }
}

export function lastTrackedEventId(eventType) {
  return lastEventId.get(eventType) || null;
}

// App session heartbeat: fire a single 'app_open' on mount and a 'app_close'
// on `pagehide`. Useful for engagement metrics without a real RUM SDK.
export function installAppSessionTelemetry() {
  if (typeof window === 'undefined') return () => {};
  if (window.__ebondhuAppSessionInstalled) return () => {};
  window.__ebondhuAppSessionInstalled = true;

  trackEvent('app_open', { ua: navigator.userAgent });
  const onHide = () => trackEvent('app_close', { ts: Date.now() });
  window.addEventListener('pagehide', onHide);
  return () => window.removeEventListener('pagehide', onHide);
}
