use base64::{engine::general_purpose::STANDARD as BASE64, Engine as _};
use notify::{Config as NotifyConfig, Event, RecommendedWatcher, RecursiveMode, Watcher};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{mpsc, Arc, Mutex};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Emitter, Manager, State};
use tauri_plugin_dialog::DialogExt;

mod smtc;
mod viewers;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VaultEntry {
    pub name: String,
    pub path: String,
    pub file_count: usize,
    pub last_opened: u64,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SavedConfig {
    #[serde(default)]
    pub saved_vaults: Vec<VaultEntry>,
    pub active_path: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FileItem {
    pub id: String,
    pub name: String,
    pub path: String,
    pub full_path: String,
    #[serde(rename = "type")]
    pub file_type: String,
    pub extension: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub size: Option<u64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub last_modified: Option<u64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub module_name: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub children: Option<Vec<FileItem>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub tags: Option<Vec<String>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub content: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DirectoryScanResponse {
    pub name: String,
    pub path: String,
    pub sub_directories: Vec<String>,
    pub files: Vec<FileItem>,
    pub all_vaults: Vec<VaultEntry>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SavedDirectoryResponse {
    pub current: Option<DirectoryScanResponse>,
    pub all_vaults: Vec<VaultEntry>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RenameResponse {
    pub success: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub new_path: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub new_name: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RemoveVaultResponse {
    pub updated_vaults: Vec<VaultEntry>,
    pub active_path: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ServerStatus {
    pub active: bool,
    pub port: Option<u16>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct FileChangedPayload {
    full_path: String,
    rel_path: String,
    content: String,
    size: u64,
    last_modified: u64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct FileDeletedPayload {
    full_path: String,
    rel_path: String,
}

struct WatcherHandle {
    _watcher: RecommendedWatcher,
    stop_flag: Arc<AtomicBool>,
}

pub struct AppState {
    last_written_files: Arc<Mutex<HashMap<String, Instant>>>,
    watcher: Mutex<Option<WatcherHandle>>,
}

impl Default for AppState {
    fn default() -> Self {
        Self {
            last_written_files: Arc::new(Mutex::new(HashMap::new())),
            watcher: Mutex::new(None),
        }
    }
}

fn now_millis() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

fn normalize_path_key(path: &Path) -> String {
    path.to_string_lossy().replace('/', "\\").to_lowercase()
}

fn mark_file_as_written_locally(map: &Arc<Mutex<HashMap<String, Instant>>>, file_path: &Path) {
    let key = normalize_path_key(file_path);
    if let Ok(mut guard) = map.lock() {
        let now = Instant::now();
        guard.insert(key, now);
        if guard.len() > 200 {
            guard.retain(|_, ts| now.duration_since(*ts) <= Duration::from_secs(1));
        }
    }
}

fn is_recent_self_write(map: &Arc<Mutex<HashMap<String, Instant>>>, file_path: &Path) -> bool {
    let key = normalize_path_key(file_path);
    if let Ok(guard) = map.lock() {
        if let Some(ts) = guard.get(&key) {
            return ts.elapsed() < Duration::from_millis(300);
        }
    }
    false
}

fn config_file_path(app: &AppHandle) -> PathBuf {
    let base = app
        .path()
        .app_data_dir()
        .unwrap_or_else(|_| std::env::temp_dir().join("notestack"));
    if !base.exists() {
        let _ = fs::create_dir_all(&base);
    }
    base.join("notestack-config.json")
}

fn get_saved_config(app: &AppHandle) -> SavedConfig {
    let path = config_file_path(app);
    if let Ok(data) = fs::read_to_string(&path) {
        if let Ok(cfg) = serde_json::from_str::<SavedConfig>(&data) {
            return cfg;
        }
    }
    SavedConfig::default()
}

fn save_config(app: &AppHandle, saved_vaults: Option<Vec<VaultEntry>>, active_path: Option<Option<String>>) {
    let mut existing = get_saved_config(app);
    if let Some(vaults) = saved_vaults {
        existing.saved_vaults = vaults;
    }
    if let Some(active) = active_path {
        existing.active_path = active;
    }
    let path = config_file_path(app);
    if let Ok(json) = serde_json::to_string_pretty(&existing) {
        let _ = fs::write(path, json);
    }
}

fn classify_file_type(ext: &str) -> &'static str {
    match ext {
        "md" | "markdown" | "txt" => "md",
        "pdf" => "pdf",
        "docx" | "doc" => "docx",
        "xlsx" | "xlsm" | "xlsb" | "xls" | "ods" => "xlsx",
        "pptx" | "ppt" | "ppsx" | "pps" | "pptm" | "potx" | "pot" | "potm" | "odp" => "pptx",
        "png" | "jpg" | "jpeg" | "gif" | "svg" | "webp" => "image",
        "mp4" | "webm" | "ogv" | "mov" | "mkv" => "video",
        "mp3" | "wav" | "ogg" | "flac" | "m4a" | "aac" | "opus" | "wma" | "weba" => "audio",
        "yt" | "ytvd" | "ytpy" => "yt",
        "csv" => "csv",
        "ipynb" => "ipynb",
        "js" | "ts" | "py" | "java" | "cpp" | "c" | "html" | "css" | "json" | "rs" | "go" | "sh"
        | "sql" | "xml" | "yaml" => "code",
        _ => "other",
    }
}

fn is_watched_text_ext(ext: &str) -> bool {
    matches!(
        ext,
        "md" | "markdown"
            | "txt"
            | "log"
            | "json"
            | "js"
            | "jsx"
            | "ts"
            | "tsx"
            | "py"
            | "ipynb"
            | "rs"
            | "java"
            | "c"
            | "cpp"
            | "h"
            | "hpp"
            | "css"
            | "html"
            | "xml"
            | "yaml"
            | "yml"
            | "toml"
            | "sql"
            | "sh"
            | "csv"
            | "tsv"
            | "yt"
            | "ytvd"
            | "ytpy"
    )
}

fn scan_directory_recursively(
    dir_path: &Path,
    module_name: &str,
    current_rel_path: &str,
) -> (Vec<String>, Vec<FileItem>) {
    let mut sub_dirs = Vec::new();
    let mut files = Vec::new();

    let entries = match fs::read_dir(dir_path) {
        Ok(e) => e,
        Err(_) => return (sub_dirs, files),
    };

    for entry in entries.flatten() {
        let name = entry.file_name().to_string_lossy().to_string();
        let full_path = entry.path();
        let rel_path = if current_rel_path.is_empty() {
            name.clone()
        } else {
            format!("{}/{}", current_rel_path, name)
        };

        let Ok(file_type) = entry.file_type() else {
            continue;
        };

        if file_type.is_dir() {
            sub_dirs.push(name.clone());
            let (child_sub_dirs, child_files) =
                scan_directory_recursively(&full_path, &name, &rel_path);
            sub_dirs.extend(child_sub_dirs);

            files.push(FileItem {
                id: format!("dir-{}", rel_path),
                name: name.clone(),
                path: format!("/{}", rel_path),
                full_path: full_path.to_string_lossy().to_string(),
                file_type: "folder".to_string(),
                extension: String::new(),
                size: None,
                last_modified: None,
                module_name: Some(name),
                children: Some(child_files),
                tags: None,
                content: None,
            });
        } else if file_type.is_file() {
            let ext = full_path
                .extension()
                .map(|e| e.to_string_lossy().to_lowercase())
                .unwrap_or_default();
            let classified = classify_file_type(&ext).to_string();
            let meta = fs::metadata(&full_path).ok();
            let size = meta.as_ref().map(|m| m.len()).unwrap_or(0);
            let last_modified = meta
                .and_then(|m| m.modified().ok())
                .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
                .map(|d| d.as_millis() as u64)
                .unwrap_or(0);
            let effective_module = if module_name.is_empty() {
                dir_path
                    .file_name()
                    .map(|n| n.to_string_lossy().to_string())
                    .unwrap_or_default()
            } else {
                module_name.to_string()
            };

            files.push(FileItem {
                id: format!("file-{}", rel_path),
                name,
                path: format!("/{}", rel_path),
                full_path: full_path.to_string_lossy().to_string(),
                file_type: classified,
                extension: ext.clone(),
                size: Some(size),
                last_modified: Some(last_modified),
                module_name: Some(effective_module.clone()),
                children: None,
                tags: Some(vec![ext, effective_module.to_lowercase()]),
                content: None,
            });
        }
    }

    (sub_dirs, files)
}

fn should_ignore_watch_path(root: &Path, path: &Path) -> bool {
    let Ok(rel) = path.strip_prefix(root) else {
        return false;
    };
    let rel_str = rel.to_string_lossy();
    if rel_str.contains(".git") || rel_str.ends_with('~') {
        return true;
    }
    rel.components().any(|c| {
        c.as_os_str()
            .to_string_lossy()
            .starts_with('.')
    })
}

fn setup_vault_watcher(app: &AppHandle, state: &AppState, dir_path: &Path) {
    if let Ok(mut guard) = state.watcher.lock() {
        if let Some(prev) = guard.take() {
            prev.stop_flag.store(true, Ordering::SeqCst);
        }
    }

    if !dir_path.exists() {
        return;
    }

    let (tx, rx) = mpsc::channel::<notify::Result<Event>>();
    let mut watcher = match RecommendedWatcher::new(tx, NotifyConfig::default()) {
        Ok(w) => w,
        Err(err) => {
            eprintln!("Failed to create directory watcher: {}", err);
            return;
        }
    };

    if let Err(err) = watcher.watch(dir_path, RecursiveMode::Recursive) {
        eprintln!("Failed to watch directory {:?}: {}", dir_path, err);
        return;
    }

    let stop_flag = Arc::new(AtomicBool::new(false));
    let thread_stop = Arc::clone(&stop_flag);
    let app_handle = app.clone();
    let root_path = dir_path.to_path_buf();
    let written_map = Arc::clone(&state.last_written_files);

    std::thread::spawn(move || {
        let mut pending_rescan_at: Option<Instant> = None;

        while !thread_stop.load(Ordering::SeqCst) {
            match rx.recv_timeout(Duration::from_millis(100)) {
                Ok(Ok(event)) => {
                    let mut relevant = false;
                    for path in event.paths {
                        if should_ignore_watch_path(&root_path, &path) {
                            continue;
                        }
                        if is_recent_self_write(&written_map, &path) {
                            continue;
                        }
                        relevant = true;

                        let rel_path = path
                            .strip_prefix(&root_path)
                            .map(|p| p.to_string_lossy().replace('\\', "/"))
                            .unwrap_or_default();
                        let full_path_str = path.to_string_lossy().to_string();

                        if path.exists() {
                            if let Ok(meta) = fs::metadata(&path) {
                                if meta.is_file() {
                                    let ext = path
                                        .extension()
                                        .map(|e| e.to_string_lossy().to_lowercase())
                                        .unwrap_or_default();
                                    if is_watched_text_ext(&ext) {
                                        if let Ok(content) = fs::read_to_string(&path) {
                                            let last_modified = meta
                                                .modified()
                                                .ok()
                                                .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
                                                .map(|d| d.as_millis() as u64)
                                                .unwrap_or(0);
                                            let payload = FileChangedPayload {
                                                full_path: full_path_str,
                                                rel_path,
                                                content,
                                                size: meta.len(),
                                                last_modified,
                                            };
                                            let _ = app_handle.emit("fs:file-changed", payload);
                                        }
                                    }
                                }
                            }
                        } else {
                            let payload = FileDeletedPayload {
                                full_path: full_path_str,
                                rel_path,
                            };
                            let _ = app_handle.emit("fs:file-deleted", payload);
                        }
                    }

                    if relevant {
                        pending_rescan_at = Some(Instant::now() + Duration::from_millis(300));
                    }
                }
                Ok(Err(_)) => {}
                Err(mpsc::RecvTimeoutError::Timeout) => {}
                Err(mpsc::RecvTimeoutError::Disconnected) => break,
            }

            if let Some(due) = pending_rescan_at {
                if Instant::now() >= due {
                    pending_rescan_at = None;
                    if root_path.exists() {
                        let dir_name = root_path
                            .file_name()
                            .map(|n| n.to_string_lossy().to_string())
                            .unwrap_or_default();
                        let (sub_dirs, files) =
                            scan_directory_recursively(&root_path, &dir_name, "");
                        let cfg = get_saved_config(&app_handle);
                        let payload = DirectoryScanResponse {
                            name: dir_name,
                            path: root_path.to_string_lossy().to_string(),
                            sub_directories: sub_dirs,
                            files,
                            all_vaults: cfg.saved_vaults,
                        };
                        let _ = app_handle.emit("fs:vault-updated", payload);
                    }
                }
            }
        }
    });

    if let Ok(mut guard) = state.watcher.lock() {
        *guard = Some(WatcherHandle {
            _watcher: watcher,
            stop_flag,
        });
    }
}

fn decode_audio_or_base64_if_needed(file_path: &str, content: &str) -> Option<Vec<u8>> {
    if content.starts_with("data:audio/") || file_path.ends_with(".wav") {
        let stripped = if let Some(idx) = content.find(";base64,") {
            if content.starts_with("data:audio/") {
                &content[idx + 8..]
            } else {
                content
            }
        } else {
            content
        };
        if let Ok(bytes) = BASE64.decode(stripped.trim()) {
            return Some(bytes);
        }
    }
    None
}

fn copy_dir_recursive(src: &Path, dst: &Path) -> std::io::Result<()> {
    fs::create_dir_all(dst)?;
    for entry in fs::read_dir(src)? {
        let entry = entry?;
        let target = dst.join(entry.file_name());
        if entry.file_type()?.is_dir() {
            copy_dir_recursive(&entry.path(), &target)?;
        } else {
            fs::copy(entry.path(), target)?;
        }
    }
    Ok(())
}

fn unique_dest_path(target_dir: &Path, file_name: &str, source_path: Option<&Path>) -> PathBuf {
    let mut dest = target_dir.join(file_name);
    let same_as_source = source_path.map(|s| s == dest).unwrap_or(false);
    if dest.exists() && !same_as_source {
        let p = Path::new(file_name);
        let stem = p
            .file_stem()
            .map(|s| s.to_string_lossy().to_string())
            .unwrap_or_else(|| file_name.to_string());
        let ext = p
            .extension()
            .map(|e| format!(".{}", e.to_string_lossy()))
            .unwrap_or_default();
        let mut counter = 1usize;
        while dest.exists() {
            dest = target_dir.join(format!("{} ({}){}", stem, counter, ext));
            counter += 1;
        }
    }
    dest
}

#[tauri::command]
fn open_directory_dialog(
    app: AppHandle,
    state: State<AppState>,
) -> Option<DirectoryScanResponse> {
    let picked = app
        .dialog()
        .file()
        .set_title("Select Main Collection Directory for noDir")
        .blocking_pick_folder()?;

    let dir_path = picked.into_path().ok()?;
    let dir_path_str = dir_path.to_string_lossy().to_string();
    let dir_name = dir_path
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_else(|| dir_path_str.clone());

    let mut cfg = get_saved_config(&app);
    let (sub_dirs, files) = scan_directory_recursively(&dir_path, &dir_name, "");

    let entry = VaultEntry {
        name: dir_name.clone(),
        path: dir_path_str.clone(),
        file_count: files.len(),
        last_opened: now_millis(),
    };

    if let Some(existing) = cfg.saved_vaults.iter_mut().find(|v| v.path == dir_path_str) {
        *existing = entry;
    } else {
        cfg.saved_vaults.push(entry);
    }

    save_config(
        &app,
        Some(cfg.saved_vaults.clone()),
        Some(Some(dir_path_str.clone())),
    );
    setup_vault_watcher(&app, &state, &dir_path);

    Some(DirectoryScanResponse {
        name: dir_name,
        path: dir_path_str,
        sub_directories: sub_dirs,
        files,
        all_vaults: cfg.saved_vaults,
    })
}

#[tauri::command]
fn scan_directory(
    app: AppHandle,
    state: State<AppState>,
    dir_path: String,
    persist: Option<bool>,
) -> Option<DirectoryScanResponse> {
    let path = PathBuf::from(&dir_path);
    if dir_path.is_empty() || !path.exists() {
        return None;
    }
    let dir_name = path
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_else(|| dir_path.clone());
    let (sub_dirs, files) = scan_directory_recursively(&path, &dir_name, "");
    let cfg = get_saved_config(&app);
    if persist.unwrap_or(true) {
        save_config(&app, None, Some(Some(dir_path.clone())));
        setup_vault_watcher(&app, &state, &path);
    }

    Some(DirectoryScanResponse {
        name: dir_name,
        path: dir_path,
        sub_directories: sub_dirs,
        files,
        all_vaults: cfg.saved_vaults,
    })
}

#[tauri::command]
async fn read_file_text(file_path: String) -> Option<String> {
    tauri::async_runtime::spawn_blocking(move || fs::read_to_string(file_path).ok())
        .await
        .ok()
        .flatten()
}

#[tauri::command]
async fn read_file_buffer(file_path: String) -> Result<tauri::ipc::Response, String> {
    tauri::async_runtime::spawn_blocking(move || {
        fs::read(file_path)
            .map(tauri::ipc::Response::new)
            .map_err(|e| e.to_string())
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
fn write_file_text(state: State<AppState>, file_path: String, content: String) -> bool {
    if file_path.is_empty() {
        return false;
    }
    let path = PathBuf::from(&file_path);
    if let Some(parent) = path.parent() {
        if !parent.exists() && fs::create_dir_all(parent).is_err() {
            return false;
        }
    }
    mark_file_as_written_locally(&state.last_written_files, &path);
    if let Some(bytes) = decode_audio_or_base64_if_needed(&file_path, &content) {
        fs::write(&path, bytes).is_ok()
    } else {
        fs::write(&path, content).is_ok()
    }
}

#[tauri::command]
fn write_file_buffer(
    state: State<AppState>,
    file_path: String,
    buffer: serde_json::Value,
) -> bool {
    if file_path.is_empty() {
        return false;
    }
    let path = PathBuf::from(&file_path);
    if let Some(parent) = path.parent() {
        if !parent.exists() && fs::create_dir_all(parent).is_err() {
            return false;
        }
    }
    mark_file_as_written_locally(&state.last_written_files, &path);

    let bytes: Vec<u8> = match buffer {
        serde_json::Value::String(s) => {
            let stripped = if let Some(idx) = s.find(";base64,") {
                if s.starts_with("data:audio/") {
                    &s[idx + 8..]
                } else {
                    s.as_str()
                }
            } else {
                s.as_str()
            };
            match BASE64.decode(stripped.trim()) {
                Ok(b) => b,
                Err(_) => return false,
            }
        }
        serde_json::Value::Array(arr) => arr
            .into_iter()
            .filter_map(|v| v.as_u64().map(|n| n as u8))
            .collect(),
        _ => return false,
    };

    fs::write(&path, bytes).is_ok()
}

#[tauri::command]
fn create_new_file(
    app: AppHandle,
    state: State<AppState>,
    parent_path: String,
    file_name: String,
    content: String,
) -> Option<FileItem> {
    let parent = PathBuf::from(&parent_path);
    if !parent.exists() && fs::create_dir_all(&parent).is_err() {
        return None;
    }
    let full_path = parent.join(&file_name);
    mark_file_as_written_locally(&state.last_written_files, &full_path);
    if fs::write(&full_path, &content).is_err() {
        return None;
    }

    let meta = fs::metadata(&full_path).ok();
    let size = meta.as_ref().map(|m| m.len()).unwrap_or(0);
    let last_modified = meta
        .and_then(|m| m.modified().ok())
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0);

    let cfg = get_saved_config(&app);
    let full_path_str = full_path.to_string_lossy().to_string();
    let rel_path = if let Some(active) = cfg.active_path {
        if full_path_str.starts_with(&active) {
            let trimmed = full_path_str[active.len()..].replace('\\', "/");
            if trimmed.starts_with('/') {
                trimmed
            } else {
                format!("/{}", trimmed)
            }
        } else {
            format!("/{}", file_name)
        }
    } else {
        format!("/{}", file_name)
    };

    let ext = full_path
        .extension()
        .map(|e| e.to_string_lossy().to_lowercase())
        .unwrap_or_default();
    let file_type = classify_file_type(&ext).to_string();

    Some(FileItem {
        id: format!("file-{}", rel_path),
        name: file_name,
        path: rel_path,
        full_path: full_path_str,
        file_type,
        extension: ext,
        size: Some(size),
        last_modified: Some(last_modified),
        module_name: None,
        children: None,
        tags: None,
        content: Some(content),
    })
}

#[tauri::command]
fn create_new_folder(parent_path: String, folder_name: String) -> Option<FileItem> {
    let full_path = PathBuf::from(&parent_path).join(&folder_name);
    if !full_path.exists() && fs::create_dir_all(&full_path).is_err() {
        return None;
    }
    let full_path_str = full_path.to_string_lossy().to_string();
    Some(FileItem {
        id: format!("dir-{}", full_path_str),
        name: folder_name.clone(),
        path: format!("/{}", folder_name),
        full_path: full_path_str,
        file_type: "folder".to_string(),
        extension: String::new(),
        size: None,
        last_modified: None,
        module_name: Some(folder_name),
        children: Some(Vec::new()),
        tags: None,
        content: None,
    })
}

#[tauri::command]
fn get_saved_directory(app: AppHandle, state: State<AppState>) -> SavedDirectoryResponse {
    let cfg = get_saved_config(&app);
    let vaults = cfg.saved_vaults;
    let mut current = None;

    if let Some(active) = cfg.active_path {
        let active_pb = PathBuf::from(&active);
        if active_pb.exists() {
            let dir_name = active_pb
                .file_name()
                .map(|n| n.to_string_lossy().to_string())
                .unwrap_or_else(|| active.clone());
            let (sub_dirs, files) = scan_directory_recursively(&active_pb, &dir_name, "");
            setup_vault_watcher(&app, &state, &active_pb);
            current = Some(DirectoryScanResponse {
                name: dir_name,
                path: active,
                sub_directories: sub_dirs,
                files,
                all_vaults: vaults.clone(),
            });
        }
    }

    if current.is_none() {
        if let Some(first) = vaults.first() {
            let first_pb = PathBuf::from(&first.path);
            if first_pb.exists() {
                let (sub_dirs, files) =
                    scan_directory_recursively(&first_pb, &first.name, "");
                setup_vault_watcher(&app, &state, &first_pb);
                current = Some(DirectoryScanResponse {
                    name: first.name.clone(),
                    path: first.path.clone(),
                    sub_directories: sub_dirs,
                    files,
                    all_vaults: vaults.clone(),
                });
            }
        }
    }

    SavedDirectoryResponse {
        current,
        all_vaults: vaults,
    }
}

#[cfg(target_os = "windows")]
fn is_nodir_default_handler(path: &Path) -> bool {
    use std::ffi::OsStr;
    use std::os::windows::ffi::OsStrExt;

    let ext = match path.extension().and_then(|e| e.to_str()) {
        Some(e) if !e.is_empty() => format!(".{}", e),
        _ => return false,
    };

    #[link(name = "shlwapi")]
    extern "system" {
        fn AssocQueryStringW(
            flags: u32,
            str_type: i32,
            psz_assoc: *const u16,
            psz_extra: *const u16,
            psz_out: *mut u16,
            pcch_out: *mut u32,
        ) -> i32;
    }

    const ASSOCF_NONE: u32 = 0;
    const ASSOCSTR_EXECUTABLE: i32 = 2;

    let assoc_w: Vec<u16> = OsStr::new(&ext).encode_wide().chain(std::iter::once(0)).collect();
    let open_w: Vec<u16> = OsStr::new("open").encode_wide().chain(std::iter::once(0)).collect();
    let mut buf = vec![0u16; 1024];
    let mut len: u32 = buf.len() as u32;

    let hr = unsafe {
        AssocQueryStringW(
            ASSOCF_NONE,
            ASSOCSTR_EXECUTABLE,
            assoc_w.as_ptr(),
            open_w.as_ptr(),
            buf.as_mut_ptr(),
            &mut len,
        )
    };

    if hr != 0 || len == 0 {
        return false;
    }

    let exe_path = String::from_utf16_lossy(&buf[..(len as usize).saturating_sub(1)]).to_lowercase();
    if let Ok(current_exe) = std::env::current_exe() {
        let current_str = current_exe.to_string_lossy().to_lowercase();
        if exe_path == current_str {
            return true;
        }
    }
    exe_path.ends_with("\\nodir.exe") || exe_path.ends_with("/nodir.exe") || exe_path == "nodir.exe"
}

#[tauri::command]
fn open_external_file(file_path: String) -> String {
    let path = Path::new(&file_path);
    if file_path.is_empty() || !path.exists() {
        return "File does not exist".to_string();
    }

    #[cfg(target_os = "windows")]
    if path.is_file() && is_nodir_default_handler(path) {
        let win_path = file_path.replace('/', "\\");
        return match std::process::Command::new("rundll32.exe")
            .args(["shell32.dll,OpenAs_RunDLL", &win_path])
            .spawn()
        {
            Ok(_) => String::new(),
            Err(err) => err.to_string(),
        };
    }

    match open::that(path) {
        Ok(_) => String::new(),
        Err(err) => err.to_string(),
    }
}

#[tauri::command]
fn open_external_url(url: String) -> bool {
    if url.starts_with("http:") || url.starts_with("https:") || url.starts_with("mailto:") {
        open::that(&url).is_ok()
    } else {
        false
    }
}

#[tauri::command]
fn delete_item(item_path: String) -> bool {
    let path = Path::new(&item_path);
    if item_path.is_empty() || !path.exists() {
        return false;
    }
    if path.is_dir() {
        fs::remove_dir_all(path).is_ok()
    } else {
        fs::remove_file(path).is_ok()
    }
}

#[tauri::command]
fn rename_item(old_path: String, new_name: String) -> RenameResponse {
    let old = PathBuf::from(&old_path);
    let trimmed = new_name.trim().to_string();
    if old_path.is_empty() || !old.exists() || trimmed.is_empty() {
        return RenameResponse {
            success: false,
            new_path: None,
            new_name: None,
            error: Some("Item path does not exist or invalid name".to_string()),
        };
    }

    let Some(parent) = old.parent() else {
        return RenameResponse {
            success: false,
            new_path: None,
            new_name: None,
            error: Some("Invalid parent directory".to_string()),
        };
    };

    let new_path = parent.join(&trimmed);
    if old != new_path {
        if let Err(err) = fs::rename(&old, &new_path) {
            return RenameResponse {
                success: false,
                new_path: None,
                new_name: None,
                error: Some(err.to_string()),
            };
        }
    }

    RenameResponse {
        success: true,
        new_path: Some(new_path.to_string_lossy().to_string()),
        new_name: Some(trimmed),
        error: None,
    }
}

#[tauri::command]
fn copy_item(source_path: String, target_dir: String) -> bool {
    let src = PathBuf::from(&source_path);
    let dst_dir = PathBuf::from(&target_dir);
    if source_path.is_empty() || !src.exists() || target_dir.is_empty() {
        return false;
    }
    let Some(file_name) = src.file_name().map(|n| n.to_string_lossy().to_string()) else {
        return false;
    };
    let dest = unique_dest_path(&dst_dir, &file_name, None);
    if src.is_dir() {
        copy_dir_recursive(&src, &dest).is_ok()
    } else {
        fs::copy(&src, &dest).is_ok()
    }
}

#[tauri::command]
fn move_item(source_path: String, target_dir: String) -> bool {
    let src = PathBuf::from(&source_path);
    let dst_dir = PathBuf::from(&target_dir);
    if source_path.is_empty() || !src.exists() || target_dir.is_empty() {
        return false;
    }
    let Some(file_name) = src.file_name().map(|n| n.to_string_lossy().to_string()) else {
        return false;
    };
    let dest = unique_dest_path(&dst_dir, &file_name, Some(&src));
    if src == dest {
        return true;
    }
    if fs::rename(&src, &dest).is_ok() {
        return true;
    }
    // Cross-device fallback: copy then delete
    let copied = if src.is_dir() {
        copy_dir_recursive(&src, &dest).is_ok()
    } else {
        fs::copy(&src, &dest).is_ok()
    };
    if copied {
        if src.is_dir() {
            let _ = fs::remove_dir_all(&src);
        } else {
            let _ = fs::remove_file(&src);
        }
        true
    } else {
        false
    }
}

#[tauri::command]
fn get_server_status() -> ServerStatus {
    ServerStatus {
        active: false,
        port: None,
    }
}

#[tauri::command]
fn save_vault_list(app: AppHandle, vaults: Vec<VaultEntry>) -> bool {
    save_config(&app, Some(vaults), None);
    true
}

#[tauri::command]
fn remove_saved_vault(app: AppHandle, vault_path: String) -> RemoveVaultResponse {
    let cfg = get_saved_config(&app);
    let updated_vaults: Vec<VaultEntry> = cfg
        .saved_vaults
        .into_iter()
        .filter(|v| v.path != vault_path)
        .collect();
    let active_path = if cfg.active_path.as_deref() == Some(vault_path.as_str()) {
        updated_vaults.first().map(|v| v.path.clone())
    } else {
        cfg.active_path
    };
    save_config(&app, Some(updated_vaults.clone()), Some(active_path.clone()));
    RemoveVaultResponse {
        updated_vaults,
        active_path,
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct IdeCommandResult {
    pub exit_code: i32,
    pub stdout: String,
    pub stderr: String,
    pub duration_ms: u64,
}

#[tauri::command]
async fn run_ide_command(command: String, cwd: Option<String>) -> Result<IdeCommandResult, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let start = Instant::now();
        #[cfg(target_os = "windows")]
        let mut cmd = {
            use std::os::windows::process::CommandExt;
            let mut c = std::process::Command::new("cmd");
            c.raw_arg(format!("/C {command}"));
            c.creation_flags(0x08000000); // CREATE_NO_WINDOW
            c
        };
        #[cfg(not(target_os = "windows"))]
        let mut cmd = {
            let mut c = std::process::Command::new("sh");
            c.args(["-c", &command]);
            c
        };

        if let Some(dir) = cwd.as_deref().filter(|d| !d.trim().is_empty()) {
            let p = Path::new(dir);
            if p.is_dir() {
                cmd.current_dir(p);
            }
        }

        let output = cmd
            .output()
            .map_err(|e| format!("Failed to execute command: {e}"))?;

        let duration_ms = start.elapsed().as_millis() as u64;
        Ok(IdeCommandResult {
            exit_code: output.status.code().unwrap_or(-1),
            stdout: String::from_utf8_lossy(&output.stdout).into_owned(),
            stderr: String::from_utf8_lossy(&output.stderr).into_owned(),
            duration_ms,
        })
    })
    .await
    .map_err(|e| format!("IDE command task failed: {e}"))?
}

#[tauri::command]
async fn run_python_notebook(
    driver_code: String,
    payload_json: String,
    cwd: Option<String>,
) -> Result<IdeCommandResult, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let start = Instant::now();
        let temp_dir = std::env::temp_dir();
        let driver_path = temp_dir.join("nodir_jnb_driver.py");
        let payload_path = temp_dir.join("nodir_jnb_payload.json");

        std::fs::write(&driver_path, driver_code.as_bytes())
            .map_err(|e| format!("Failed to write Python driver: {e}"))?;
        std::fs::write(&payload_path, payload_json.as_bytes())
            .map_err(|e| format!("Failed to write notebook payload: {e}"))?;

        let make_cmd = |bin: &str| {
            let mut c = std::process::Command::new(bin);
            #[cfg(target_os = "windows")]
            {
                use std::os::windows::process::CommandExt;
                c.creation_flags(0x08000000); // CREATE_NO_WINDOW
            }
            if let Some(dir) = cwd.as_deref().filter(|d| !d.trim().is_empty()) {
                let p = Path::new(dir);
                if p.is_dir() {
                    c.current_dir(p);
                }
            }
            c.arg(&driver_path).arg(&payload_path);
            c
        };

        let output = match make_cmd("python").output() {
            Ok(out) => out,
            Err(_) => {
                #[cfg(target_os = "windows")]
                let fallback = {
                    let mut c = std::process::Command::new("py");
                    use std::os::windows::process::CommandExt;
                    c.creation_flags(0x08000000);
                    if let Some(dir) = cwd.as_deref().filter(|d| !d.trim().is_empty()) {
                        let p = Path::new(dir);
                        if p.is_dir() {
                            c.current_dir(p);
                        }
                    }
                    c.arg("-3").arg(&driver_path).arg(&payload_path);
                    c.output()
                };
                #[cfg(not(target_os = "windows"))]
                let fallback = make_cmd("python3").output();

                fallback.map_err(|e| format!("Failed to launch Python (ensure python is on PATH): {e}"))?
            }
        };

        let duration_ms = start.elapsed().as_millis() as u64;
        Ok(IdeCommandResult {
            exit_code: output.status.code().unwrap_or(-1),
            stdout: String::from_utf8_lossy(&output.stdout).into_owned(),
            stderr: String::from_utf8_lossy(&output.stderr).into_owned(),
            duration_ms,
        })
    })
    .await
    .map_err(|e| format!("Python notebook task failed: {e}"))?
}

struct PersistentKernel {
    child: std::process::Child,
    stdin: std::process::ChildStdin,
    stdout: std::io::BufReader<std::process::ChildStdout>,
}

#[derive(Default)]
pub struct KernelState(Arc<Mutex<HashMap<String, PersistentKernel>>>);

#[tauri::command]
async fn run_python_cell_fast(
    state: tauri::State<'_, KernelState>,
    kernel_key: String,
    code: String,
    exec_num: u32,
    driver_code: String,
    cwd: Option<String>,
) -> Result<IdeCommandResult, String> {
    let map_arc = state.0.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let start = Instant::now();
        let mut map = map_arc.lock().map_err(|e| format!("Kernel lock error: {e}"))?;

        let needs_spawn = match map.get_mut(&kernel_key) {
            Some(k) => match k.child.try_wait() {
                Ok(None) => false,
                _ => {
                    map.remove(&kernel_key);
                    true
                }
            },
            None => true,
        };

        if needs_spawn {
            let temp_dir = std::env::temp_dir();
            let driver_path = temp_dir.join("nodir_jnb_kernel.py");
            std::fs::write(&driver_path, driver_code.as_bytes())
                .map_err(|e| format!("Failed to write kernel driver: {e}"))?;

            let spawn_bin = |bin: &str, extra_arg: Option<&str>| {
                let mut c = std::process::Command::new(bin);
                #[cfg(target_os = "windows")]
                {
                    use std::os::windows::process::CommandExt;
                    c.creation_flags(0x08000000);
                }
                if let Some(dir) = cwd.as_deref().filter(|d| !d.trim().is_empty()) {
                    let p = Path::new(dir);
                    if p.is_dir() {
                        c.current_dir(p);
                    }
                }
                if let Some(arg) = extra_arg {
                    c.arg(arg);
                }
                c.arg("-u")
                    .arg(&driver_path)
                    .stdin(std::process::Stdio::piped())
                    .stdout(std::process::Stdio::piped())
                    .stderr(std::process::Stdio::piped())
                    .spawn()
            };

            let mut child = match spawn_bin("python", None) {
                Ok(ch) => ch,
                Err(_) => {
                    #[cfg(target_os = "windows")]
                    let fb = spawn_bin("py", Some("-3"));
                    #[cfg(not(target_os = "windows"))]
                    let fb = spawn_bin("python3", None);
                    fb.map_err(|e| format!("Failed to start Python kernel: {e}"))?
                }
            };

            let stdin = child.stdin.take().ok_or("Failed to open kernel stdin")?;
            let stdout = std::io::BufReader::new(child.stdout.take().ok_or("Failed to open kernel stdout")?);
            map.insert(kernel_key.clone(), PersistentKernel { child, stdin, stdout });
        }

        let kernel = map.get_mut(&kernel_key).ok_or("Kernel missing after spawn")?;
        let req = serde_json::json!({ "code": code, "execNum": exec_num }).to_string();

        use std::io::{BufRead, Write};
        if let Err(e) = writeln!(kernel.stdin, "{req}").and_then(|_| kernel.stdin.flush()) {
            let _ = kernel.child.kill();
            map.remove(&kernel_key);
            return Err(format!("Kernel write failed: {e}"));
        }

        let mut line = String::new();
        loop {
            line.clear();
            match kernel.stdout.read_line(&mut line) {
                Ok(0) => {
                    let _ = kernel.child.kill();
                    map.remove(&kernel_key);
                    return Err("Python kernel exited unexpectedly.".to_string());
                }
                Ok(_) => {
                    if line.starts_with("__JNB_OUT__") {
                        break;
                    }
                }
                Err(e) => {
                    let _ = kernel.child.kill();
                    map.remove(&kernel_key);
                    return Err(format!("Kernel read failed: {e}"));
                }
            }
        }

        Ok(IdeCommandResult {
            exit_code: 0,
            stdout: line,
            stderr: String::new(),
            duration_ms: start.elapsed().as_millis() as u64,
        })
    })
    .await
    .map_err(|e| format!("Python kernel task failed: {e}"))?
}

#[tauri::command]
fn restart_python_kernel(state: tauri::State<'_, KernelState>, kernel_key: String) -> Result<(), String> {
    let mut map = state.0.lock().map_err(|e| format!("Kernel lock error: {e}"))?;
    if let Some(mut k) = map.remove(&kernel_key) {
        let _ = k.child.kill();
        let _ = k.child.wait();
    }
    Ok(())
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PlaylistVideoEntry {
    pub video_id: String,
    pub title: String,
}

fn extract_balanced_json_object(text: &str, start_brace: usize) -> Option<&str> {
    let bytes = text.as_bytes();
    if bytes.get(start_brace).copied() != Some(b'{') {
        return None;
    }
    let mut depth: i32 = 0;
    let mut in_string = false;
    let mut escaped = false;
    for (offset, &b) in bytes[start_brace..].iter().enumerate() {
        if in_string {
            if escaped {
                escaped = false;
            } else if b == b'\\' {
                escaped = true;
            } else if b == b'"' {
                in_string = false;
            }
            continue;
        }
        match b {
            b'"' => in_string = true,
            b'{' => depth += 1,
            b'}' => {
                depth -= 1;
                if depth == 0 {
                    return Some(&text[start_brace..=start_brace + offset]);
                }
            }
            _ => {}
        }
    }
    None
}

fn collect_playlist_videos(val: &serde_json::Value, seen: &mut std::collections::HashSet<String>, out: &mut Vec<PlaylistVideoEntry>) {
    match val {
        serde_json::Value::Object(map) => {
            if let Some(renderer) = map
                .get("playlistVideoRenderer")
                .or_else(|| map.get("playlistPanelVideoRenderer"))
                .and_then(|v| v.as_object())
            {
                if let Some(vid) = renderer.get("videoId").and_then(|v| v.as_str()) {
                    if !vid.is_empty() && seen.insert(vid.to_string()) {
                        let title = renderer
                            .get("title")
                            .and_then(|t| {
                                t.get("runs")
                                    .and_then(|r| r.as_array())
                                    .and_then(|arr| arr.first())
                                    .and_then(|item| item.get("text"))
                                    .and_then(|s| s.as_str())
                                    .or_else(|| t.get("simpleText").and_then(|s| s.as_str()))
                            })
                            .unwrap_or("")
                            .trim()
                            .to_string();
                        out.push(PlaylistVideoEntry {
                            video_id: vid.to_string(),
                            title: if title.is_empty() {
                                format!("Video #{}", out.len() + 1)
                            } else {
                                title
                            },
                        });
                    }
                }
            }
            for v in map.values() {
                collect_playlist_videos(v, seen, out);
            }
        }
        serde_json::Value::Array(arr) => {
            for item in arr {
                collect_playlist_videos(item, seen, out);
            }
        }
        _ => {}
    }
}

#[tauri::command]
async fn fetch_youtube_playlist(playlist_id: String) -> Result<Vec<PlaylistVideoEntry>, String> {
    let pid = playlist_id.trim().to_string();
    if pid.len() < 4 || pid.len() > 128 || !pid.chars().all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-') {
        return Err("Invalid YouTube playlist ID".to_string());
    }

    tauri::async_runtime::spawn_blocking(move || {
        let url = format!("https://www.youtube.com/playlist?list={pid}&hl=en");
        let mut cmd = std::process::Command::new("curl");
        #[cfg(target_os = "windows")]
        {
            use std::os::windows::process::CommandExt;
            cmd.creation_flags(0x08000000); // CREATE_NO_WINDOW
        }
        cmd.args([
            "-sL",
            "--max-time",
            "15",
            "-A",
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
            "-H",
            "Accept-Language: en-US,en;q=0.9",
            &url,
        ]);

        let output = cmd.output().map_err(|e| format!("Failed to fetch playlist: {e}"))?;
        if !output.status.success() {
            return Err("Failed to download playlist page".to_string());
        }
        let html = String::from_utf8_lossy(&output.stdout);

        let markers = ["var ytInitialData = ", "window[\"ytInitialData\"] = ", "ytInitialData = "];
        let mut parsed_json: Option<serde_json::Value> = None;
        for marker in markers {
            if let Some(pos) = html.find(marker) {
                let after = pos + marker.len();
                if let Some(rel_brace) = html[after..].find('{') {
                    if let Some(json_slice) = extract_balanced_json_object(&html, after + rel_brace) {
                        if let Ok(val) = serde_json::from_str::<serde_json::Value>(json_slice) {
                            parsed_json = Some(val);
                            break;
                        }
                    }
                }
            }
        }

        let mut seen = std::collections::HashSet::new();
        let mut videos = Vec::new();
        if let Some(val) = parsed_json {
            collect_playlist_videos(&val, &mut seen, &mut videos);
        }

        // Fallback: YouTube public playlist RSS feed (returns up to 15 videos with titles)
        if videos.is_empty() {
            let rss_url = format!("https://www.youtube.com/feeds/videos.xml?playlist_id={pid}");
            let mut rss_cmd = std::process::Command::new("curl");
            #[cfg(target_os = "windows")]
            {
                use std::os::windows::process::CommandExt;
                rss_cmd.creation_flags(0x08000000);
            }
            rss_cmd.args(["-sL", "--max-time", "12", &rss_url]);
            if let Ok(rss_out) = rss_cmd.output() {
                if rss_out.status.success() {
                    let xml = String::from_utf8_lossy(&rss_out.stdout);
                    for entry in xml.split("<entry>").skip(1) {
                        let vid = entry
                            .split("<yt:videoId>")
                            .nth(1)
                            .and_then(|s| s.split("</yt:videoId>").next())
                            .map(|s| s.trim().to_string())
                            .unwrap_or_default();
                        let title = entry
                            .split("<title>")
                            .nth(1)
                            .and_then(|s| s.split("</title>").next())
                            .map(|s| s.trim().replace("&amp;", "&").replace("&lt;", "<").replace("&gt;", ">").replace("&#39;", "'").replace("&quot;", "\""))
                            .unwrap_or_default();
                        if !vid.is_empty() && seen.insert(vid.clone()) {
                            videos.push(PlaylistVideoEntry {
                                video_id: vid,
                                title: if title.is_empty() { format!("Video #{}", videos.len() + 1) } else { title },
                            });
                        }
                    }
                }
            }
        }

        if videos.is_empty() {
            return Err("No videos found in this playlist (it may be private or empty)".to_string());
        }
        Ok(videos)
    })
    .await
    .map_err(|e| format!("Task join error: {e}"))?
}

#[tauri::command]
async fn start_native_drag(
    app: AppHandle,
    window: tauri::Window,
    paths: Vec<String>,
) -> Result<String, String> {
    let file_paths: Vec<PathBuf> = paths.into_iter().map(PathBuf::from).collect();
    if file_paths.is_empty() {
        return Err("No paths provided".to_string());
    }
    let (tx, rx) = std::sync::mpsc::channel();
    let icon_bytes = include_bytes!("../icons/32x32.png").to_vec();
    app.run_on_main_thread(move || {
        let res = drag::start_drag(
            &window,
            drag::DragItem::Files(file_paths),
            drag::Image::Raw(icon_bytes),
            |_result, _cursor_pos| {},
            drag::Options {
                skip_animatation_on_cancel_or_failure: false,
                mode: drag::DragMode::Copy,
            },
        )
        .map(|_| "ok".to_string())
        .map_err(|e| e.to_string());
        let _ = tx.send(res);
    })
    .map_err(|e| e.to_string())?;
    rx.recv().map_err(|e| e.to_string())?
}

fn build_external_file_item(path: &Path) -> Option<FileItem> {
    if !path.is_file() {
        return None;
    }
    let abs_path = std::path::absolute(path).unwrap_or_else(|_| path.to_path_buf());
    let full_path = abs_path.to_string_lossy().to_string();
    let name = abs_path
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_else(|| full_path.clone());
    let ext = abs_path
        .extension()
        .map(|e| e.to_string_lossy().to_lowercase())
        .unwrap_or_default();
    let classified = classify_file_type(&ext).to_string();
    let meta = fs::metadata(&abs_path).ok();
    let size = meta.as_ref().map(|m| m.len());
    let last_modified = meta
        .and_then(|m| m.modified().ok())
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map(|d| d.as_millis() as u64);
    let module_name = abs_path
        .parent()
        .and_then(|p| p.file_name())
        .map(|n| n.to_string_lossy().to_string());

    Some(FileItem {
        id: format!("ext-{}", full_path),
        name,
        path: full_path.clone(),
        full_path,
        file_type: classified,
        extension: ext,
        size,
        last_modified,
        module_name,
        children: None,
        tags: None,
        content: None,
    })
}

#[tauri::command]
fn get_launch_files(app: AppHandle, state: State<AppState>) -> Vec<FileItem> {
    let mut items = Vec::new();
    let mut watched_dir: Option<PathBuf> = None;
    for arg in std::env::args().skip(1) {
        if arg.starts_with('-') {
            continue;
        }
        let p = Path::new(&arg);
        if let Some(item) = build_external_file_item(p) {
            if watched_dir.is_none() {
                if let Some(parent) = Path::new(&item.full_path).parent() {
                    watched_dir = Some(parent.to_path_buf());
                }
            }
            items.push(item);
        }
    }
    if let Some(dir) = watched_dir {
        setup_vault_watcher(&app, &state, &dir);
    }
    items
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WindowBoundsInfo {
    pub label: String,
    pub title: String,
    pub x: i32,
    pub y: i32,
    pub width: u32,
    pub height: u32,
    pub is_focused: bool,
}

#[tauri::command]
fn get_open_windows(app: AppHandle) -> Vec<WindowBoundsInfo> {
    let mut windows = Vec::new();
    for (label, win) in app.webview_windows() {
        let pos = win.outer_position().ok();
        let size = win.outer_size().ok();
        if let (Some(p), Some(s)) = (pos, size) {
            windows.push(WindowBoundsInfo {
                label,
                title: win.title().unwrap_or_else(|_| "noDir".to_string()),
                x: p.x,
                y: p.y,
                width: s.width,
                height: s.height,
                is_focused: win.is_focused().unwrap_or(false),
            });
        }
    }
    windows
}

#[tauri::command]
async fn create_new_window(
    app: AppHandle,
    x: Option<f64>,
    y: Option<f64>,
    transfer_key: Option<String>,
) -> Result<String, String> {
    let ts = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0);
    let label = format!("nodir-win-{}", ts);
    let route = match transfer_key.filter(|k| !k.trim().is_empty()) {
        Some(key) => format!("index.html?transferKey={}", key),
        None => "index.html?newWindow=1".to_string(),
    };

    let mut builder = tauri::WebviewWindowBuilder::new(
        &app,
        &label,
        tauri::WebviewUrl::App(route.into()),
    )
    .title("noDir")
    .inner_size(1366.0, 868.0)
    .min_inner_size(1000.0, 650.0)
    .background_color(tauri::window::Color(11, 15, 25, 255))
    .resizable(true)
    .zoom_hotkeys_enabled(true);

    if let (Some(px), Some(py)) = (x, y) {
        builder = builder.position(px.max(0.0), py.max(0.0));
    }

    builder.build().map_err(|e| format!("Failed to create window: {e}"))?;
    Ok(label)
}

#[tauri::command]
fn transfer_tab_to_window(
    app: AppHandle,
    target_label: String,
    payload_json: String,
) -> Result<(), String> {
    app.emit_to(&target_label, "nodir:tab-transfer", payload_json)
        .map_err(|e| format!("Failed to emit tab transfer: {e}"))?;
    if let Some(win) = app.get_webview_window(&target_label) {
        let _ = win.unminimize();
        let _ = win.set_focus();
    }
    Ok(())
}

#[cfg(target_os = "windows")]
fn register_windows_app_identity() {
    use std::ffi::OsStr;
    use std::os::windows::ffi::OsStrExt;

    fn to_wide(s: &str) -> Vec<u16> {
        OsStr::new(s).encode_wide().chain(std::iter::once(0)).collect()
    }

    #[link(name = "shell32")]
    extern "system" {
        fn SetCurrentProcessExplicitAppUserModelID(app_id: *const u16) -> i32;
    }

    #[link(name = "advapi32")]
    extern "system" {
        fn RegCreateKeyExW(
            h_key: isize,
            lp_sub_key: *const u16,
            reserved: u32,
            lp_class: *const u16,
            dw_options: u32,
            sam_desired: u32,
            lp_security_attributes: *const std::ffi::c_void,
            phk_result: *mut isize,
            lpdw_disposition: *mut u32,
        ) -> i32;
        fn RegSetValueExW(
            h_key: isize,
            lp_value_name: *const u16,
            reserved: u32,
            dw_type: u32,
            lp_data: *const u8,
            cb_data: u32,
        ) -> i32;
        fn RegCloseKey(h_key: isize) -> i32;
    }

    const HKEY_CURRENT_USER: isize = 0x8000_0001u32 as i32 as isize;
    const KEY_WRITE: u32 = 0x20006;
    const REG_SZ: u32 = 1;

    let existing_wv2_args = std::env::var("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS").unwrap_or_default();
    if !existing_wv2_args.contains("HardwareMediaKeyHandling") {
        let updated = if existing_wv2_args.trim().is_empty() {
            "--disable-features=HardwareMediaKeyHandling".to_string()
        } else {
            format!("{existing_wv2_args} --disable-features=HardwareMediaKeyHandling")
        };
        std::env::set_var("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS", updated);
    }

    let app_id = to_wide("com.nodir.app");
    unsafe {
        let _ = SetCurrentProcessExplicitAppUserModelID(app_id.as_ptr());

        let subkey = to_wide("Software\\Classes\\AppUserModelId\\com.nodir.app");
        let mut hkey: isize = 0;
        if RegCreateKeyExW(
            HKEY_CURRENT_USER,
            subkey.as_ptr(),
            0,
            std::ptr::null(),
            0,
            KEY_WRITE,
            std::ptr::null(),
            &mut hkey,
            std::ptr::null_mut(),
        ) == 0
        {
            let name_key = to_wide("DisplayName");
            let name_val = to_wide("noDir");
            let _ = RegSetValueExW(
                hkey,
                name_key.as_ptr(),
                0,
                REG_SZ,
                name_val.as_ptr() as *const u8,
                (name_val.len() * 2) as u32,
            );

            if let Ok(local_app_data) = std::env::var("LOCALAPPDATA") {
                let icon_dir = std::path::PathBuf::from(local_app_data).join("com.nodir.app");
                let _ = std::fs::create_dir_all(&icon_dir);

                let ico_file = icon_dir.join("nodir-icon.ico");
                let ico_bytes: &[u8] = include_bytes!("../icons/icon.ico");
                let needs_ico = std::fs::metadata(&ico_file)
                    .map(|m| m.len() != ico_bytes.len() as u64)
                    .unwrap_or(true);
                if needs_ico {
                    let _ = std::fs::write(&ico_file, ico_bytes);
                }

                let png_file = icon_dir.join("nodir-icon.png");
                let png_bytes: &[u8] = include_bytes!("../icons/128x128.png");
                let needs_png = std::fs::metadata(&png_file)
                    .map(|m| m.len() != png_bytes.len() as u64)
                    .unwrap_or(true);
                if needs_png {
                    let _ = std::fs::write(&png_file, png_bytes);
                }

                let icon_str = png_file.to_string_lossy().to_string();
                let icon_key = to_wide("IconUri");
                let icon_val = to_wide(&icon_str);
                let _ = RegSetValueExW(
                    hkey,
                    icon_key.as_ptr(),
                    0,
                    REG_SZ,
                    icon_val.as_ptr() as *const u8,
                    (icon_val.len() * 2) as u32,
                );

                let bg_key = to_wide("IconBackgroundColor");
                let bg_val = to_wide("0");
                let _ = RegSetValueExW(
                    hkey,
                    bg_key.as_ptr(),
                    0,
                    REG_SZ,
                    bg_val.as_ptr() as *const u8,
                    (bg_val.len() * 2) as u32,
                );
            }

            let _ = RegCloseKey(hkey);
        }
    }
}

#[tauri::command]
fn update_smtc_metadata(
    title: String,
    artist: String,
    album: String,
    is_playing: bool,
    media_type: String,
) {
    smtc::update_smtc(&title, &artist, &album, is_playing, &media_type);
}

#[tauri::command]
fn clear_smtc_metadata() {
    smtc::clear_smtc();
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    #[cfg(target_os = "windows")]
    register_windows_app_identity();

    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            smtc::init_smtc(app.handle());
            Ok(())
        })
        .manage(AppState::default())
        .manage(KernelState::default())
        .manage(viewers::PdfCache::default())
        .manage(viewers::DocxRenderCache::default())
        .manage(viewers::PptxRenderCache::default())
        .invoke_handler(tauri::generate_handler![
            open_directory_dialog,
            scan_directory,
            read_file_text,
            read_file_buffer,
            write_file_text,
            write_file_buffer,
            create_new_file,
            create_new_folder,
            get_saved_directory,
            open_external_file,
            open_external_url,
            delete_item,
            rename_item,
            copy_item,
            move_item,
            get_server_status,
            save_vault_list,
            remove_saved_vault,
            run_ide_command,
            run_python_notebook,
            run_python_cell_fast,
            restart_python_kernel,
            fetch_youtube_playlist,
            start_native_drag,
            get_launch_files,
            get_open_windows,
            create_new_window,
            transfer_tab_to_window,
            viewers::inspect_pdf,
            viewers::render_pdf_page,
            viewers::get_pdf_page_text,
            viewers::search_pdf,
            viewers::parse_docx,
            viewers::inspect_docx_pages,
            viewers::render_docx_page,
            viewers::get_docx_page_text,
            viewers::search_docx,
            viewers::parse_markdown_craft,
            viewers::parse_xlsx,
            viewers::parse_csv,
            viewers::parse_pptx,
            viewers::inspect_pptx_slides,
            viewers::render_pptx_slide,
            viewers::get_pptx_slide_text,
            viewers::decode_image_craft,
            viewers::probe_video_craft,
            update_smtc_metadata,
            clear_smtc_metadata,
        ])
        .run(tauri::generate_context!())
        .expect("error while running noDir Tauri application");
}
