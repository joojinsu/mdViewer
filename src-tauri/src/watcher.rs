use notify::{Config, Event, EventKind, RecommendedWatcher, RecursiveMode, Watcher};
use serde::Serialize;
use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, State};

const SELF_SAVE_SUPPRESS_MS: u64 = 1200;

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ExternalFileChangedPayload {
    pub path: String,
}

#[derive(Clone)]
struct InnerState {
    watched_files: Arc<Mutex<HashMap<PathBuf, String>>>,
    watched_dirs: Arc<Mutex<HashMap<PathBuf, usize>>>,
    self_saves: Arc<Mutex<HashMap<PathBuf, Instant>>>,
}

pub struct FileWatcherState {
    inner: InnerState,
    watcher: Arc<Mutex<Option<RecommendedWatcher>>>,
}

fn normalize_watch_key(path: &Path) -> PathBuf {
    fs::canonicalize(path).unwrap_or_else(|_| path.to_path_buf())
}

impl InnerState {
    fn new() -> Self {
        Self {
            watched_files: Arc::new(Mutex::new(HashMap::new())),
            watched_dirs: Arc::new(Mutex::new(HashMap::new())),
            self_saves: Arc::new(Mutex::new(HashMap::new())),
        }
    }

    fn mark_self_save(&self, path: &Path) {
        let key = normalize_watch_key(path);
        if let Ok(mut guard) = self.self_saves.lock() {
            guard.insert(key, Instant::now());
        }
    }

    fn is_self_save(&self, key: &Path) -> bool {
        if let Ok(mut guard) = self.self_saves.lock() {
            if let Some(saved_at) = guard.get(key).copied() {
                if saved_at.elapsed() < Duration::from_millis(SELF_SAVE_SUPPRESS_MS) {
                    return true;
                }
                guard.remove(key);
            }
        }
        false
    }
}

impl FileWatcherState {
    #[cfg(test)]
    pub fn new_inert() -> Self {
        Self {
            inner: InnerState::new(),
            watcher: Arc::new(Mutex::new(None)),
        }
    }

    pub fn new_with_app(app: AppHandle) -> Self {
        let inner = InnerState::new();
        let event_inner = inner.clone();

        let watcher = RecommendedWatcher::new(
            move |res: notify::Result<Event>| {
                let event = match res {
                    Ok(ev) => ev,
                    Err(_) => return,
                };

                let is_change = matches!(
                    event.kind,
                    EventKind::Modify(_) | EventKind::Create(_)
                );
                if !is_change {
                    return;
                }

                let mut emitted_paths: HashSet<String> = HashSet::new();
                for ev_path in event.paths {
                    let key = normalize_watch_key(&ev_path);
                    let original = {
                        let guard = match event_inner.watched_files.lock() {
                            Ok(g) => g,
                            Err(_) => continue,
                        };
                        guard.get(&key).cloned()
                    };

                    if let Some(orig_path) = original {
                        if !event_inner.is_self_save(&key) {
                            emitted_paths.insert(orig_path);
                        }
                    }
                }

                for orig_path in emitted_paths {
                    let _ = app.emit(
                        "fs-file-changed",
                        ExternalFileChangedPayload { path: orig_path },
                    );
                }
            },
            Config::default(),
        )
        .ok();

        Self {
            inner,
            watcher: Arc::new(Mutex::new(watcher)),
        }
    }

    pub fn mark_self_save(&self, path: &Path) {
        self.inner.mark_self_save(path);
    }

    pub fn watch_path(&self, raw_path: &str) -> Result<(), String> {
        let path = Path::new(raw_path);
        let parent = path
            .parent()
            .filter(|p| !p.as_os_str().is_empty())
            .ok_or_else(|| "File has no parent directory".to_string())?;
        let dir_key = normalize_watch_key(parent);
        let file_key = normalize_watch_key(path);

        {
            let mut files = self
                .inner
                .watched_files
                .lock()
                .map_err(|_| "Watcher lock poisoned".to_string())?;
            if files.contains_key(&file_key) {
                return Ok(());
            }
            files.insert(file_key, raw_path.to_string());
        }

        let mut dirs = self
            .inner
            .watched_dirs
            .lock()
            .map_err(|_| "Watcher dirs lock poisoned".to_string())?;
        let count = dirs.entry(dir_key.clone()).or_insert(0);
        if *count == 0 {
            if let Ok(mut w_guard) = self.watcher.lock() {
                if let Some(w) = w_guard.as_mut() {
                    let _ = w.watch(&dir_key, RecursiveMode::NonRecursive);
                }
            }
        }
        *count += 1;
        Ok(())
    }

    pub fn unwatch_path(&self, raw_path: &str) -> Result<(), String> {
        let path = Path::new(raw_path);
        let file_key = normalize_watch_key(path);

        let removed = {
            let mut files = self
                .inner
                .watched_files
                .lock()
                .map_err(|_| "Watcher lock poisoned".to_string())?;
            files.remove(&file_key).is_some()
        };

        if !removed {
            return Ok(());
        }

        if let Some(parent) = path.parent().filter(|p| !p.as_os_str().is_empty()) {
            let dir_key = normalize_watch_key(parent);
            let mut dirs = self
                .inner
                .watched_dirs
                .lock()
                .map_err(|_| "Watcher dirs lock poisoned".to_string())?;
            if let Some(count) = dirs.get_mut(&dir_key) {
                *count = count.saturating_sub(1);
                if *count == 0 {
                    dirs.remove(&dir_key);
                    if let Ok(mut w_guard) = self.watcher.lock() {
                        if let Some(w) = w_guard.as_mut() {
                            let _ = w.unwatch(&dir_key);
                        }
                    }
                }
            }
        }
        Ok(())
    }
}

#[tauri::command]
pub fn watch_file(path: String, state: State<'_, FileWatcherState>) -> Result<(), String> {
    state.watch_path(&path)
}

#[tauri::command]
pub fn unwatch_file(path: String, state: State<'_, FileWatcherState>) -> Result<(), String> {
    state.unwatch_path(&path)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    #[test]
    fn suppresses_self_saves_and_tracks_watch_refs() {
        let state = FileWatcherState::new_inert();
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let dir = std::env::temp_dir().join(format!("mdviewer_watch_{nanos}"));
        fs::create_dir_all(&dir).unwrap();
        let file = dir.join("note.md");
        fs::write(&file, "# hi").unwrap();

        let file_str = file.to_string_lossy().to_string();
        state.watch_path(&file_str).unwrap();
        state.mark_self_save(&file);
        assert!(state.inner.is_self_save(&normalize_watch_key(&file)));

        state.unwatch_path(&file_str).unwrap();
        assert!(state.inner.watched_files.lock().unwrap().is_empty());
        assert!(state.inner.watched_dirs.lock().unwrap().is_empty());

        let _ = fs::remove_dir_all(&dir);
    }
}
