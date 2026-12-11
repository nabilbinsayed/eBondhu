const STATUS_URL = 'http://127.0.0.1:47831/status';
const api = globalThis.browser || globalThis.chrome;

let cached = { active: false, endsAt: 0, label: '', blockedDomains: [] };
let lastFetch = 0;

function normalizeHost(raw) {
  return String(raw || '').trim().toLowerCase().replace(/^www\./, '');
}

function isBlockedUrl(urlStr, domains) {
  try {
    const u = new URL(urlStr);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    const host = normalizeHost(u.hostname);
    for (const d of domains || []) {
      const dom = normalizeHost(d);
      if (dom && (host === dom || host.endsWith(`.${dom}`))) return host;
    }
  } catch {
    return null;
  }
  return null;
}

async function refreshStatus(force = false) {
  const now = Date.now();
  if (!force && now - lastFetch < 3000) return cached;
  lastFetch = now;
  try {
    const res = await fetch(STATUS_URL, { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      cached = {
        active: !!data.active && Number(data.endsAt) > Date.now(),
        endsAt: Number(data.endsAt) || 0,
        label: String(data.label || ''),
        blockedDomains: Array.isArray(data.blockedDomains) ? data.blockedDomains : [],
      };
      return cached;
    }
  } catch {
    // eBondhu desktop not running — stay completely inert
  }
  cached = { active: false, endsAt: 0, label: '', blockedDomains: [] };
  return cached;
}

async function checkTab(tabId, url) {
  if (!url || !url.startsWith('http')) return;
  const st = await refreshStatus();
  if (!st.active || st.endsAt <= Date.now()) return;
  const host = isBlockedUrl(url, st.blockedDomains);
  if (!host) return;
  const target = api.runtime.getURL(
    `blocked.html?host=${encodeURIComponent(host)}&endsAt=${encodeURIComponent(String(st.endsAt))}&label=${encodeURIComponent(st.label)}`
  );
  try {
    await api.tabs.update(tabId, { url: target });
  } catch {
    // tab closed
  }
}

api.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  const url = changeInfo.url || (changeInfo.status === 'loading' ? tab?.url : null);
  if (url) checkTab(tabId, url);
});

api.tabs.onActivated.addListener(async ({ tabId }) => {
  try {
    const tab = await api.tabs.get(tabId);
    if (tab?.url) checkTab(tabId, tab.url);
  } catch {
    // ignore
  }
});

setInterval(async () => {
  const st = await refreshStatus(true);
  if (!st.active) return;
  try {
    const tabs = await api.tabs.query({ active: true });
    for (const tab of tabs) {
      if (tab.id && tab.url) checkTab(tab.id, tab.url);
    }
  } catch {
    // ignore
  }
}, 5000);
