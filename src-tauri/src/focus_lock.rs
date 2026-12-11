//! Desktop Focus Lock: zero-root process watcher + loopback-only status server
//! for the companion eBondhu Focus Guard browser extension.
//!
//! Works identically across Linux, Windows, and macOS without admin/sudo.

use std::{
    sync::Arc,
    time::{SystemTime, UNIX_EPOCH},
};
#[cfg(desktop)]
use std::{collections::HashSet, time::Duration};

use serde::{Deserialize, Serialize};
use tauri::State;
#[cfg(desktop)]
use tauri::Emitter;
use tokio::sync::RwLock;
#[cfg(desktop)]
use tokio::{
    io::{AsyncReadExt, AsyncWriteExt},
    net::TcpListener,
};

pub const GUARD_PORT: u16 = 47831;

/// Critical OS / shell processes that Focus Lock will never terminate.
const PROTECTED_PROCESSES: &[&str] = &[
    "ebondhu",
    "ebondhu.exe",
    "systemd",
    "init",
    "kthreadd",
    "launchd",
    "windowserver",
    "loginwindow",
    "finder",
    "dock",
    "explorer",
    "explorer.exe",
    "csrss",
    "csrss.exe",
    "wininit",
    "wininit.exe",
    "winlogon",
    "winlogon.exe",
    "lsass",
    "lsass.exe",
    "services",
    "services.exe",
    "dwm",
    "dwm.exe",
    "svchost",
    "svchost.exe",
    "xorg",
    "xwayland",
    "hyprland",
    "sway",
    "gnome-shell",
    "kwin_wayland",
    "kwin_x11",
    "plasmashell",
    "waybar",
    "quickshell",
    "dbus-daemon",
    "pipewire",
    "pulseaudio",
    "sshd",
];

pub fn normalize_proc_name(raw: &str) -> String {
    let lower = raw.trim().to_ascii_lowercase();
    lower.strip_suffix(".exe").unwrap_or(&lower).to_string()
}

pub fn is_protected_process(name: &str) -> bool {
    let norm = normalize_proc_name(name);
    if norm.is_empty() {
        return true;
    }
    PROTECTED_PROCESSES
        .iter()
        .any(|p| normalize_proc_name(p) == norm)
}

#[derive(Clone, Debug, Default, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FocusLockConfig {
    pub ends_at: u64,
    #[serde(default)]
    pub label: String,
    #[serde(default = "default_action")]
    pub action: String, // "close" | "notify"
    #[serde(default)]
    pub blocked_apps: Vec<String>,
    #[serde(default)]
    pub blocked_domains: Vec<String>,
}

fn default_action() -> String {
    "close".to_string()
}

#[derive(Clone, Debug, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FocusLockStatus {
    pub active: bool,
    pub ends_at: u64,
    pub label: String,
    pub blocked_domains: Vec<String>,
}

#[derive(Clone, Default)]
pub struct FocusLockState {
    inner: Arc<RwLock<Option<FocusLockConfig>>>,
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

impl FocusLockState {
    pub async fn status(&self) -> FocusLockStatus {
        let guard = self.inner.read().await;
        if let Some(cfg) = guard.as_ref() {
            if cfg.ends_at > now_ms() {
                return FocusLockStatus {
                    active: true,
                    ends_at: cfg.ends_at,
                    label: cfg.label.clone(),
                    blocked_domains: cfg.blocked_domains.clone(),
                };
            }
        }
        FocusLockStatus::default()
    }

    pub async fn set(&self, cfg: Option<FocusLockConfig>) {
        *self.inner.write().await = cfg;
    }
}

/// Spawn the desktop watchdog + loopback status server once at app startup.
#[cfg(desktop)]
pub fn start_background(app: tauri::AppHandle, state: FocusLockState) {
    // 1. Loopback HTTP status server for the companion browser extension.
    let srv_state = state.clone();
    tauri::async_runtime::spawn(async move {
        if let Ok(listener) = TcpListener::bind(("127.0.0.1", GUARD_PORT)).await {
            loop {
                let Ok((mut socket, _)) = listener.accept().await else {
                    continue;
                };
                let st = srv_state.clone();
                tauri::async_runtime::spawn(async move {
                    let mut buf = [0u8; 1024];
                    let _ = tokio::time::timeout(Duration::from_secs(2), socket.read(&mut buf)).await;
                    let status = st.status().await;
                    let body = serde_json::to_string(&status).unwrap_or_else(|_| "{\"active\":false}".into());
                    let resp = format!(
                        "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nAccess-Control-Allow-Origin: *\r\nCache-Control: no-store\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                        body.len(),
                        body
                    );
                    let _ = socket.write_all(resp.as_bytes()).await;
                });
            }
        }
    });

    // 2. Process watchdog (polls every 2s only while a focus session is active).
    tauri::async_runtime::spawn(async move {
        use sysinfo::{ProcessesToUpdate, System};
        let mut sys = System::new();
        let mut interval = tokio::time::interval(Duration::from_secs(2));
        loop {
            interval.tick().await;
            let cfg = {
                let g = state.inner.read().await;
                g.clone()
            };
            let Some(cfg) = cfg else {
                continue;
            };
            if cfg.ends_at <= now_ms() {
                state.set(None).await;
                continue;
            }
            if cfg.blocked_apps.is_empty() {
                continue;
            }
            let targets: HashSet<String> = cfg
                .blocked_apps
                .iter()
                .map(|s| normalize_proc_name(s))
                .filter(|s| !s.is_empty() && !is_protected_process(s))
                .collect();
            if targets.is_empty() {
                continue;
            }

            sys.refresh_processes(ProcessesToUpdate::All, true);
            for process in sys.processes().values() {
                let pname = process.name().to_string_lossy();
                let norm = normalize_proc_name(&pname);
                if targets.contains(&norm) && !is_protected_process(&norm) {
                    if cfg.action != "notify" {
                        let _ = process.kill();
                    }
                    let _ = app.emit("focus-lock-hit", norm);
                }
            }
        }
    });
}

#[tauri::command]
pub async fn focus_lock_start(
    config: FocusLockConfig,
    state: State<'_, FocusLockState>,
) -> Result<(), String> {
    state.set(Some(config)).await;
    Ok(())
}

#[tauri::command]
pub async fn focus_lock_stop(state: State<'_, FocusLockState>) -> Result<(), String> {
    state.set(None).await;
    Ok(())
}

#[tauri::command]
pub async fn focus_lock_status(state: State<'_, FocusLockState>) -> Result<FocusLockStatus, String> {
    Ok(state.status().await)
}

#[tauri::command]
pub async fn focus_lock_list_apps() -> Result<Vec<String>, String> {
    #[cfg(desktop)]
    {
        use sysinfo::{ProcessesToUpdate, System};
        let mut sys = System::new();
        sys.refresh_processes(ProcessesToUpdate::All, true);
        let mut names = HashSet::new();
        for proc in sys.processes().values() {
            let raw = proc.name().to_string_lossy().to_string();
            let norm = normalize_proc_name(&raw);
            if norm.len() >= 2 && !is_protected_process(&norm) && !norm.starts_with("kworker") {
                names.insert(norm);
            }
        }
        let mut out: Vec<String> = names.into_iter().collect();
        out.sort();
        Ok(out)
    }
    #[cfg(mobile)]
    {
        Ok(vec![])
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn protected_process_denylist_blocks_critical_os_and_self() {
        assert!(is_protected_process("systemd"));
        assert!(is_protected_process("explorer.exe"));
        assert!(is_protected_process("Explorer.EXE"));
        assert!(is_protected_process("WindowServer"));
        assert!(is_protected_process("eBondhu"));
        assert!(is_protected_process("hyprland"));
        assert!(!is_protected_process("discord"));
        assert!(!is_protected_process("steam.exe"));
    }

    #[tokio::test]
    async fn status_reflects_active_window_and_expires() {
        let state = FocusLockState::default();
        assert!(!state.status().await.active);

        let future = now_ms() + 60_000;
        state
            .set(Some(FocusLockConfig {
                ends_at: future,
                label: "Deep work".into(),
                action: "close".into(),
                blocked_apps: vec!["discord".into()],
                blocked_domains: vec!["youtube.com".into()],
            }))
            .await;

        let st = state.status().await;
        assert!(st.active);
        assert_eq!(st.label, "Deep work");
        assert_eq!(st.blocked_domains, vec!["youtube.com"]);

        state.set(None).await;
        assert!(!state.status().await.active);
    }
}
