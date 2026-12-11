//! eBondhu native shell.
//!
//! The web app does everything with data; this side only adds what a browser
//! can't do:
//!   * p2p sync over iroh (same Wi-Fi via mDNS, or the internet with hole
//!     punching and an encrypted relay fallback)
//!   * real files and folders (backups, sync folder)
//!   * HTTP without CORS (WebDAV)
//!   * a small always-on-top window with to-dos, checklists and the timer
//!
//! Sync protocol: one bidirectional stream per connection. The dialer sends
//! its bundle and finishes, then reads the other side's bundle. The acceptor
//! reads first, replies with its own, and hands the received bytes to the web
//! app. Bundles are already end-to-end encrypted by the web app with the
//! group key, so this layer never sees plaintext and never needs to know who
//! is "allowed": a bundle that doesn't decrypt is simply ignored.

mod focus_lock;

use std::{
    collections::{HashMap, HashSet},
    io::Write,
    path::{Path, PathBuf},
    str::FromStr,
    sync::Arc,
    time::Duration,
};

use iroh::{
    endpoint::{presets, Connection},
    protocol::{AcceptError, ProtocolHandler, Router},
    Endpoint, PublicKey, SecretKey,
};
use iroh_mdns_address_lookup::MdnsAddressLookup;
use serde::Serialize;
use tauri::{Emitter, Manager, State};
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_fs::{FilePath, FsExt, OpenOptions};
use tokio::sync::{Mutex, RwLock};

const ALPN: &[u8] = b"ebondhu/sync/1";
const MAX_BUNDLE: usize = 64 * 1024 * 1024;

#[derive(Default)]
struct P2p {
    router: Mutex<Option<Router>>,
    outbox: Arc<RwLock<Vec<u8>>>,
}

type OnReceive = Arc<dyn Fn(Vec<u8>) + Send + Sync>;

#[derive(Clone)]
struct SyncProto {
    outbox: Arc<RwLock<Vec<u8>>>,
    on_receive: OnReceive,
}

impl std::fmt::Debug for SyncProto {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str("SyncProto")
    }
}

impl ProtocolHandler for SyncProto {
    async fn accept(&self, conn: Connection) -> Result<(), AcceptError> {
        let (mut send, mut recv) = conn.accept_bi().await?;
        let theirs = recv
            .read_to_end(MAX_BUNDLE)
            .await
            .map_err(AcceptError::from_err)?;
        let mine = self.outbox.read().await.clone();
        send.write_all(&mine).await.map_err(AcceptError::from_err)?;
        send.finish()?;
        if !theirs.is_empty() {
            (self.on_receive)(theirs);
        }
        conn.closed().await;
        Ok(())
    }
}

fn err<E: std::fmt::Display>(e: E) -> String {
    e.to_string()
}

/// The node key is this device's p2p identity. Kept in the app data folder so
/// paired devices can find us again after a restart.
fn load_secret(app: &tauri::AppHandle) -> Result<SecretKey, String> {
    let dir = app.path().app_data_dir().map_err(err)?;
    std::fs::create_dir_all(&dir).map_err(err)?;
    let path = dir.join("node.key");
    if let Ok(bytes) = std::fs::read(&path) {
        if let Ok(arr) = <[u8; 32]>::try_from(bytes.as_slice()) {
            return Ok(SecretKey::from_bytes(&arr));
        }
    }
    let key = SecretKey::generate();
    std::fs::write(&path, key.to_bytes()).map_err(err)?;
    Ok(key)
}

#[tauri::command]
async fn p2p_start(app: tauri::AppHandle, state: State<'_, P2p>) -> Result<String, String> {
    let mut guard = state.router.lock().await;
    if let Some(r) = guard.as_ref() {
        return Ok(r.endpoint().id().to_string());
    }
    let secret = load_secret(&app)?;
    let endpoint = Endpoint::builder(presets::N0)
        .secret_key(secret)
        .address_lookup(MdnsAddressLookup::builder())
        .alpns(vec![ALPN.to_vec()])
        .bind()
        .await
        .map_err(err)?;
    let id = endpoint.id().to_string();
    let emitter = app.clone();
    let proto = SyncProto {
        outbox: state.outbox.clone(),
        on_receive: Arc::new(move |bytes| {
            let _ = emitter.emit("p2p-received", bytes);
        }),
    };
    let router = Router::builder(endpoint).accept(ALPN, proto).spawn();
    *guard = Some(router);
    Ok(id)
}

#[tauri::command]
async fn p2p_set_outbox(
    request: tauri::ipc::Request<'_>,
    state: State<'_, P2p>,
) -> Result<(), String> {
    let bytes = match request.body() {
        tauri::ipc::InvokeBody::Raw(data) => data.clone(),
        tauri::ipc::InvokeBody::Json(val) => serde_json::from_value::<Vec<u8>>(
            val.get("data").cloned().unwrap_or_else(|| val.clone()),
        )
        .map_err(err)?,
    };
    *state.outbox.write().await = bytes;
    Ok(())
}

#[tauri::command]
async fn p2p_sync(
    node_id: String,
    state: State<'_, P2p>,
) -> Result<tauri::ipc::Response, String> {
    let endpoint = {
        let guard = state.router.lock().await;
        guard.as_ref().ok_or("p2p not started")?.endpoint().clone()
    };
    let peer: PublicKey = node_id.parse().map_err(err)?;
    let mine = state.outbox.read().await.clone();
    Ok(tauri::ipc::Response::new(dial(&endpoint, peer, mine).await?))
}

/// Send our bundle to a peer and get theirs back.
async fn dial(
    endpoint: &Endpoint,
    peer: impl Into<iroh::EndpointAddr>,
    mine: Vec<u8>,
) -> Result<Vec<u8>, String> {
    let work = async {
        let conn = endpoint.connect(peer, ALPN).await.map_err(err)?;
        let (mut send, mut recv) = conn.open_bi().await.map_err(err)?;
        send.write_all(&mine).await.map_err(err)?;
        send.finish().map_err(err)?;
        let theirs = recv.read_to_end(MAX_BUNDLE).await.map_err(err)?;
        conn.close(0u32.into(), b"done");
        Ok::<_, String>(theirs)
    };
    tokio::time::timeout(Duration::from_secs(20), work)
        .await
        .map_err(|_| "timed out".to_string())?
}

// ── Files ──────────────────────────────────────────────────────

// Picked files are passed to the web side as strings. On desktop that is a
// plain path; on Android it is a content:// URI, which only the fs plugin can
// open, so picked files go through `save_picked` / `read_picked`.
fn picked(p: Option<FilePath>) -> Option<String> {
    p.map(|f| f.to_string())
}

#[tauri::command]
async fn pick_save_path(app: tauri::AppHandle, name: String) -> Option<String> {
    picked(app.dialog().file().set_file_name(name).blocking_save_file())
}

#[tauri::command]
async fn pick_open_path(app: tauri::AppHandle) -> Option<String> {
    picked(app.dialog().file().blocking_pick_file())
}

#[tauri::command]
async fn save_picked(app: tauri::AppHandle, path: String, data: Vec<u8>) -> Result<(), String> {
    match FilePath::from_str(&path).map_err(err)? {
        FilePath::Path(p) => write_atomic(&p, &data),
        url => {
            let mut opts = OpenOptions::new();
            opts.write(true).create(true).truncate(true);
            let mut f = app.fs().open(url, opts).map_err(err)?;
            f.write_all(&data).map_err(err)?;
            f.sync_all().map_err(err)
        }
    }
}

#[derive(Default)]
struct AllowedDirs(Mutex<Option<HashSet<PathBuf>>>);

fn allowed_dirs_file(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let dir = app.path().app_data_dir().map_err(err)?;
    std::fs::create_dir_all(&dir).map_err(err)?;
    Ok(dir.join("allowed_dirs.json"))
}

async fn load_allowed_dirs(
    app: &tauri::AppHandle,
    state: &AllowedDirs,
) -> Result<HashSet<PathBuf>, String> {
    let mut guard = state.0.lock().await;
    if let Some(set) = guard.as_ref() {
        return Ok(set.clone());
    }
    let path = allowed_dirs_file(app)?;
    let mut set = HashSet::new();
    if let Ok(raw) = std::fs::read(&path) {
        if let Ok(list) = serde_json::from_slice::<Vec<PathBuf>>(&raw) {
            for p in list {
                if let Ok(canon) = std::fs::canonicalize(&p) {
                    set.insert(canon);
                }
            }
        }
    }
    *guard = Some(set.clone());
    Ok(set)
}

async fn authorize_dir(
    app: &tauri::AppHandle,
    state: &AllowedDirs,
    dir: PathBuf,
) -> Result<PathBuf, String> {
    let canon = std::fs::canonicalize(&dir).map_err(err)?;
    let path = allowed_dirs_file(app)?;
    let mut guard = state.0.lock().await;
    if guard.is_none() {
        let mut init = HashSet::new();
        if let Ok(raw) = std::fs::read(&path) {
            if let Ok(list) = serde_json::from_slice::<Vec<PathBuf>>(&raw) {
                for p in list {
                    if let Ok(c) = std::fs::canonicalize(&p) {
                        init.insert(c);
                    }
                }
            }
        }
        *guard = Some(init);
    }
    let set = guard.as_mut().unwrap();
    set.insert(canon.clone());
    let list: Vec<&PathBuf> = set.iter().collect();
    let json = serde_json::to_vec(&list).map_err(err)?;
    write_atomic(&path, &json)?;
    Ok(canon)
}

fn resolve_allowed_dir(allowed: &HashSet<PathBuf>, dir: &str) -> Result<PathBuf, String> {
    let canon = std::fs::canonicalize(dir).map_err(err)?;
    if !allowed.contains(&canon) {
        return Err("folder not authorized; pick it again in Settings".into());
    }
    Ok(canon)
}

fn validate_allowed_filename(name: &str) -> Result<(), String> {
    if name.is_empty()
        || name.starts_with('.')
        || name.contains('/')
        || name.contains('\\')
        || name.contains("..")
    {
        return Err("invalid filename".into());
    }
    if Path::new(name).file_name().and_then(|s| s.to_str()) != Some(name) {
        return Err("invalid filename".into());
    }
    if !(name.ends_with(".ebn") || name.ends_with(".json") || name.ends_with(".ebp")) {
        return Err("unsupported file extension".into());
    }
    Ok(())
}

fn resolve_allowed_file(
    allowed: &HashSet<PathBuf>,
    dir: &str,
    name: &str,
) -> Result<PathBuf, String> {
    validate_allowed_filename(name)?;
    let canon_dir = resolve_allowed_dir(allowed, dir)?;
    Ok(canon_dir.join(name))
}

#[tauri::command]
async fn read_picked(
    app: tauri::AppHandle,
    path: String,
) -> Result<tauri::ipc::Response, String> {
    let p = FilePath::from_str(&path).map_err(err)?;
    Ok(tauri::ipc::Response::new(app.fs().read(p).map_err(err)?))
}

#[tauri::command]
async fn pick_folder(
    app: tauri::AppHandle,
    allowed: State<'_, AllowedDirs>,
) -> Result<Option<String>, String> {
    #[cfg(desktop)]
    {
        let picked = app
            .dialog()
            .file()
            .blocking_pick_folder()
            .and_then(|f| f.into_path().ok());
        let Some(p) = picked else {
            return Ok(None);
        };
        let canon = authorize_dir(&app, &allowed, p).await?;
        Ok(Some(canon.to_string_lossy().into_owned()))
    }
    // Android/iOS have no folder picker in the dialog plugin
    #[cfg(mobile)]
    {
        let _ = (app, allowed);
        Ok(None)
    }
}

#[tauri::command]
async fn write_file(
    app: tauri::AppHandle,
    allowed: State<'_, AllowedDirs>,
    dir: String,
    name: String,
    data: Vec<u8>,
) -> Result<(), String> {
    let set = load_allowed_dirs(&app, &allowed).await?;
    let path = resolve_allowed_file(&set, &dir, &name)?;
    write_atomic(&path, &data)
}

// write to a temp file first so a crash never leaves half a backup
fn write_atomic(p: &std::path::Path, data: &[u8]) -> Result<(), String> {
    let tmp = p.with_extension("part");
    std::fs::write(&tmp, data).map_err(err)?;
    std::fs::rename(&tmp, p).map_err(err)
}

#[tauri::command]
async fn read_file(
    app: tauri::AppHandle,
    allowed: State<'_, AllowedDirs>,
    dir: String,
    name: String,
) -> Result<tauri::ipc::Response, String> {
    let set = load_allowed_dirs(&app, &allowed).await?;
    let path = resolve_allowed_file(&set, &dir, &name)?;
    Ok(tauri::ipc::Response::new(std::fs::read(path).map_err(err)?))
}

#[tauri::command]
async fn list_dir(
    app: tauri::AppHandle,
    allowed: State<'_, AllowedDirs>,
    dir: String,
) -> Result<Vec<String>, String> {
    let set = load_allowed_dirs(&app, &allowed).await?;
    let canon_dir = resolve_allowed_dir(&set, &dir)?;
    let mut out = vec![];
    for e in std::fs::read_dir(canon_dir).map_err(err)? {
        let e = e.map_err(err)?;
        if e.file_type().map(|t| t.is_file()).unwrap_or(false) {
            out.push(e.file_name().to_string_lossy().into_owned());
        }
    }
    Ok(out)
}

#[tauri::command]
async fn delete_file(
    app: tauri::AppHandle,
    allowed: State<'_, AllowedDirs>,
    dir: String,
    name: String,
) -> Result<(), String> {
    let set = load_allowed_dirs(&app, &allowed).await?;
    let path = resolve_allowed_file(&set, &dir, &name)?;
    std::fs::remove_file(path).map_err(err)
}

// ── HTTP (WebDAV) ──────────────────────────────────────────────

#[derive(Serialize)]
struct HttpResponse {
    status: u16,
    body: Vec<u8>,
}

#[tauri::command]
async fn http_request(
    url: String,
    method: String,
    headers: HashMap<String, String>,
    body: Option<Vec<u8>>,
) -> Result<HttpResponse, String> {
    if !(url.starts_with("https://") || url.starts_with("http://")) {
        return Err("only http(s) URLs".into());
    }
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(30))
        .build()
        .map_err(err)?;
    let method = reqwest::Method::from_bytes(method.as_bytes()).map_err(err)?;
    let mut req = client.request(method, &url);
    for (k, v) in headers {
        req = req.header(k, v);
    }
    if let Some(b) = body {
        req = req.body(b);
    }
    let res = req.send().await.map_err(err)?;
    let status = res.status().as_u16();
    let body = res.bytes().await.map_err(err)?.to_vec();
    Ok(HttpResponse { status, body })
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
/// Desktop: open (or bring back) the mini window, a small always-on-top
/// window showing the web app's #/mini page. It shares the main window's
/// storage, so to-dos, checklists and the timer stay in step.
#[tauri::command]
fn open_mini(app: tauri::AppHandle) -> Result<(), String> {
    #[cfg(desktop)]
    {
        use tauri::{Manager, WebviewUrl, WebviewWindowBuilder};
        if let Some(w) = app.get_webview_window("mini") {
            let _ = w.unminimize();
            w.show().map_err(|e| e.to_string())?;
            return w.set_focus().map_err(|e| e.to_string());
        }
        WebviewWindowBuilder::new(&app, "mini", WebviewUrl::App("index.html".into()))
            .initialization_script("if (location.hash !== '#/mini') location.hash = '#/mini';")
            .title("eBondhu")
            .inner_size(340.0, 520.0)
            .min_inner_size(280.0, 320.0)
            .always_on_top(true)
            .skip_taskbar(false)
            .build()
            .map(|_| ())
            .map_err(|e| e.to_string())
    }
    #[cfg(mobile)]
    {
        let _ = app;
        Err("The mini window is desktop only".into())
    }
}

#[cfg(desktop)]
fn show_main_window(app: &tauri::AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.unminimize();
        let _ = w.show();
        let _ = w.set_focus();
    }
}

#[tauri::command]
fn update_tray_status(app: tauri::AppHandle, text: String) -> Result<(), String> {
    #[cfg(desktop)]
    {
        if let Some(tray) = app.tray_by_id("main-tray") {
            let _ = tray.set_tooltip(Some(text));
        }
        Ok(())
    }
    #[cfg(mobile)]
    {
        let _ = (app, text);
        Ok(())
    }
}

#[cfg(target_os = "linux")]
fn autostart_file() -> Option<PathBuf> {
    let base = std::env::var_os("XDG_CONFIG_HOME")
        .map(PathBuf::from)
        .or_else(|| std::env::var_os("HOME").map(|h| PathBuf::from(h).join(".config")))?;
    Some(base.join("autostart").join("ebondhu.desktop"))
}

#[tauri::command]
fn get_autostart() -> Result<bool, String> {
    #[cfg(target_os = "linux")]
    {
        Ok(autostart_file().map(|p| p.exists()).unwrap_or(false))
    }
    #[cfg(not(target_os = "linux"))]
    {
        Ok(false)
    }
}

#[tauri::command]
fn set_autostart(enabled: bool) -> Result<bool, String> {
    #[cfg(target_os = "linux")]
    {
        let Some(path) = autostart_file() else {
            return Err("could not locate autostart directory".into());
        };
        if !enabled {
            let _ = std::fs::remove_file(&path);
            return Ok(false);
        }
        if let Some(parent) = path.parent() {
            std::fs::create_dir_all(parent).map_err(err)?;
        }
        let exe = std::env::current_exe().map_err(err)?;
        let content = format!(
            "[Desktop Entry]\nType=Application\nName=eBondhu\nExec=\"{}\" --minimized\nX-GNOME-Autostart-enabled=true\n",
            exe.to_string_lossy()
        );
        std::fs::write(&path, content).map_err(err)?;
        Ok(true)
    }
    #[cfg(not(target_os = "linux"))]
    {
        let _ = enabled;
        Ok(false)
    }
}

#[cfg(desktop)]
fn setup_tray(app: &tauri::AppHandle) -> Result<(), String> {
    use tauri::{
        menu::{MenuBuilder, MenuItemBuilder},
        tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    };

    let open_item = MenuItemBuilder::with_id("open", "Open eBondhu")
        .build(app)
        .map_err(err)?;
    let mini_item = MenuItemBuilder::with_id("mini", "Quick mini window")
        .build(app)
        .map_err(err)?;
    let quit_item = MenuItemBuilder::with_id("quit", "Quit")
        .build(app)
        .map_err(err)?;
    let menu = MenuBuilder::new(app)
        .item(&open_item)
        .item(&mini_item)
        .separator()
        .item(&quit_item)
        .build()
        .map_err(err)?;

    let mut builder = TrayIconBuilder::with_id("main-tray")
        .tooltip("eBondhu")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id().as_ref() {
            "open" => show_main_window(app),
            "mini" => {
                let _ = open_mini(app.clone());
            }
            "quit" => app.exit(0),
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                show_main_window(tray.app_handle());
            }
        });

    if let Some(icon) = app.default_window_icon().cloned() {
        builder = builder.icon(icon);
    }

    builder.build(app).map(|_| ()).map_err(err)
}

pub fn run() {
    let focus_state = focus_lock::FocusLockState::default();
    let bg_focus_state = focus_state.clone();
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .manage(P2p::default())
        .manage(AllowedDirs::default())
        .manage(focus_state)
        .setup(move |app| {
            #[cfg(desktop)]
            {
                let _ = setup_tray(app.handle());
                focus_lock::start_background(app.handle().clone(), bg_focus_state);
                if std::env::args().any(|a| a == "--minimized") {
                    if let Some(w) = app.get_webview_window("main") {
                        let _ = w.hide();
                    }
                }
            }
            #[cfg(mobile)]
            let _ = (app, bg_focus_state);
            Ok(())
        })
        .on_window_event(|window, event| {
            #[cfg(desktop)]
            if window.label() == "main" {
                if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                    if window.app_handle().tray_by_id("main-tray").is_some() {
                        api.prevent_close();
                        let _ = window.hide();
                    }
                }
            }
            #[cfg(mobile)]
            let _ = (window, event);
        })
        .invoke_handler(tauri::generate_handler![
            p2p_start,
            p2p_set_outbox,
            p2p_sync,
            pick_save_path,
            pick_open_path,
            pick_folder,
            save_picked,
            read_picked,
            write_file,
            read_file,
            list_dir,
            delete_file,
            http_request,
            open_mini,
            update_tray_status,
            get_autostart,
            set_autostart,
            focus_lock::focus_lock_start,
            focus_lock::focus_lock_stop,
            focus_lock::focus_lock_status,
            focus_lock::focus_lock_list_apps,
        ])
        .run(tauri::generate_context!())
        .expect("error while running eBondhu");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test(flavor = "multi_thread")]
    async fn two_devices_swap_bundles() {
        let got = Arc::new(std::sync::Mutex::new(Vec::new()));
        let got2 = got.clone();

        let a = Endpoint::builder(presets::Minimal).alpns(vec![ALPN.to_vec()]).bind().await.unwrap();
        let outbox = Arc::new(RwLock::new(b"bundle from A".to_vec()));
        let router = Router::builder(a)
            .accept(ALPN, SyncProto {
                outbox,
                on_receive: Arc::new(move |b| *got2.lock().unwrap() = b),
            })
            .spawn();
        let addr = router.endpoint().addr();

        let b = Endpoint::builder(presets::Minimal).bind().await.unwrap();
        let reply = dial(&b, addr, b"bundle from B".to_vec()).await.unwrap();

        assert_eq!(reply, b"bundle from A");
        tokio::time::sleep(Duration::from_millis(100)).await;
        assert_eq!(&*got.lock().unwrap(), b"bundle from B");
        router.shutdown().await.unwrap();
    }

    #[test]
    fn allowed_folder_rejects_traversal_and_unauthorized_dirs() {
        let base = std::env::temp_dir().join(format!("ebondhu-test-{}", std::process::id()));
        let ok_dir = base.join("authorized");
        let other_dir = base.join("other");
        std::fs::create_dir_all(&ok_dir).unwrap();
        std::fs::create_dir_all(&other_dir).unwrap();

        let mut allowed = HashSet::new();
        let canon_ok = std::fs::canonicalize(&ok_dir).unwrap();
        allowed.insert(canon_ok.clone());

        let good = resolve_allowed_file(&allowed, ok_dir.to_str().unwrap(), "dev1.ebn").unwrap();
        assert_eq!(good, canon_ok.join("dev1.ebn"));

        assert!(resolve_allowed_file(&allowed, other_dir.to_str().unwrap(), "dev1.ebn").is_err());
        assert!(resolve_allowed_file(&allowed, ok_dir.to_str().unwrap(), "../secret.json").is_err());
        assert!(resolve_allowed_file(&allowed, ok_dir.to_str().unwrap(), "sub/dev1.ebn").is_err());
        assert!(resolve_allowed_file(&allowed, ok_dir.to_str().unwrap(), ".hidden.json").is_err());
        assert!(resolve_allowed_file(&allowed, ok_dir.to_str().unwrap(), "script.sh").is_err());

        let _ = std::fs::remove_dir_all(&base);
    }
}
