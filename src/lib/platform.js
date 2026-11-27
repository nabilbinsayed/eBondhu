// Thin layer over "web" vs "Tauri app" so the rest of the code doesn't care.

export const isApp = typeof window !== 'undefined' && !!window.__TAURI_INTERNALS__;

/** Desktop app only: Android has no folder picker, so no sync folder or automatic backups there. */
export const hasFolders = isApp && !/Android|iPhone|iPad/i.test(navigator.userAgent);

let core = null;
async function tauri() {
  if (!core) core = await import('@tauri-apps/api/core');
  return core;
}

export async function invoke(cmd, args) {
  const { invoke } = await tauri();
  return invoke(cmd, args);
}

export async function listen(event, fn) {
  const { listen } = await import('@tauri-apps/api/event');
  return listen(event, fn);
}

/** Save bytes as a file the user picks (app) or downloads (web). */
export async function saveFile(name, bytes, mime = 'application/octet-stream') {
  if (isApp) {
    const path = await invoke('pick_save_path', { name });
    if (!path) return false;
    await invoke('save_picked', { path, data: Array.from(bytes) });
    return true;
  }
  const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  return true;
}

/** Ask the user for a file and return its bytes, or null. */
export async function openFile(accept = '') {
  if (isApp) {
    const path = await invoke('pick_open_path');
    if (!path) return null;
    return new Uint8Array(await invoke('read_picked', { path }));
  }
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file'; input.accept = accept;
    input.onchange = async () => {
      const f = input.files?.[0];
      resolve(f ? new Uint8Array(await f.arrayBuffer()) : null);
    };
    input.click();
  });
}

export async function pickFolder() {
  if (!hasFolders) return null;
  return invoke('pick_folder');
}

export const folder = {
  write: (dir, name, bytes) => invoke('write_file', { path: `${dir}/${name}`, data: Array.from(bytes) }),
  read: async (dir, name) => new Uint8Array(await invoke('read_file', { path: `${dir}/${name}` })),
  list: (dir) => invoke('list_dir', { path: dir }),
  remove: (dir, name) => invoke('delete_file', { path: `${dir}/${name}` }),
};

/** fetch that bypasses CORS inside the app (for WebDAV). */
export async function httpFetch(url, init) {
  if (isApp) {
    const res = await invoke('http_request', {
      url,
      method: init?.method || 'GET',
      headers: init?.headers || {},
      body: init?.body ? Array.from(init.body) : null,
    });
    return {
      ok: res.status >= 200 && res.status < 300,
      status: res.status,
      bytes: async () => new Uint8Array(res.body),
      text: async () => new TextDecoder().decode(new Uint8Array(res.body)),
    };
  }
  const r = await fetch(url, init);
  return {
    ok: r.ok, status: r.status,
    bytes: async () => new Uint8Array(await r.arrayBuffer()),
    text: () => r.text(),
  };
}
