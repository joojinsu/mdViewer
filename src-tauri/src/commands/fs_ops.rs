use serde::Serialize;
use std::cmp::Ordering;
use std::fs;
use std::path::{Path, PathBuf};
use std::time::UNIX_EPOCH;

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct FileReadResult {
    pub path: String,
    pub name: String,
    pub content: String,
    pub eol: String,
    pub modified_at: u64,
}

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct FileWriteResult {
    pub modified_at: u64,
}

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct FileNode {
    pub name: String,
    pub path: String,
    pub is_dir: bool,
    pub children: Option<Vec<FileNode>>,
}

const MAX_TREE_DEPTH: usize = 12;
const IGNORED_DIRS: [&str; 4] = [".git", "node_modules", "target", "dist"];
const SUPPORTED_EXTS: [&str; 6] = ["md", "markdown", "mdown", "mkd", "mdx", "txt"];

pub fn is_supported_doc_file(path: &Path) -> bool {
    path.extension()
        .and_then(|e| e.to_str())
        .map(|ext| {
            let lower = ext.to_ascii_lowercase();
            SUPPORTED_EXTS.contains(&lower.as_str())
        })
        .unwrap_or(false)
}

pub fn detect_eol(raw: &str) -> &'static str {
    if raw.contains("\r\n") {
        "CRLF"
    } else {
        "LF"
    }
}

pub fn normalize_to_lf(raw: &str) -> String {
    raw.replace("\r\n", "\n")
}

pub fn apply_eol(lf_content: &str, eol: &str) -> String {
    let normalized = normalize_to_lf(lf_content);
    if eol.eq_ignore_ascii_case("CRLF") {
        normalized.replace('\n', "\r\n")
    } else {
        normalized
    }
}

fn read_modified_ms(path: &Path) -> u64 {
    fs::metadata(path)
        .and_then(|meta| meta.modified())
        .ok()
        .and_then(|time| time.duration_since(UNIX_EPOCH).ok())
        .map(|dur| dur.as_millis() as u64)
        .unwrap_or(0)
}

fn scan_dir(dir: &Path, show_hidden: bool, depth: usize) -> Result<Vec<FileNode>, String> {
    if depth > MAX_TREE_DEPTH {
        return Ok(Vec::new());
    }

    let entries = fs::read_dir(dir).map_err(|e| format!("Failed to read directory: {e}"))?;
    let mut nodes: Vec<FileNode> = Vec::new();

    for entry_res in entries {
        let entry = match entry_res {
            Ok(e) => e,
            Err(_) => continue,
        };
        let path = entry.path();
        let name = entry.file_name().to_string_lossy().to_string();

        if IGNORED_DIRS.contains(&name.as_str()) {
            continue;
        }
        if !show_hidden && name.starts_with('.') {
            continue;
        }

        let is_dir = path.is_dir();
        if is_dir {
            let children = match scan_dir(&path, show_hidden, depth + 1) {
                Ok(items) => items,
                Err(_) => continue,
            };
            nodes.push(FileNode {
                name,
                path: path.to_string_lossy().to_string(),
                is_dir: true,
                children: Some(children),
            });
        } else if is_supported_doc_file(&path) {
            nodes.push(FileNode {
                name,
                path: path.to_string_lossy().to_string(),
                is_dir: false,
                children: None,
            });
        }
    }

    nodes.sort_by(|a, b| match (a.is_dir, b.is_dir) {
        (true, false) => Ordering::Less,
        (false, true) => Ordering::Greater,
        _ => a.name.to_lowercase().cmp(&b.name.to_lowercase()),
    });

    Ok(nodes)
}

#[tauri::command]
pub fn read_markdown_file(path: String) -> Result<FileReadResult, String> {
    let file_path = Path::new(&path);
    let raw = fs::read_to_string(file_path).map_err(|e| format!("Failed to read file: {e}"))?;
    let eol = detect_eol(&raw).to_string();
    let content = normalize_to_lf(&raw);
    let name = file_path
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_else(|| path.clone());
    let modified_at = read_modified_ms(file_path);

    Ok(FileReadResult {
        path,
        name,
        content,
        eol,
        modified_at,
    })
}

pub fn write_markdown_file_inner(
    path: &str,
    content: &str,
    eol: &str,
) -> Result<FileWriteResult, String> {
    let file_path = Path::new(path);
    if let Some(parent) = file_path.parent() {
        if !parent.as_os_str().is_empty() {
            fs::create_dir_all(parent)
                .map_err(|e| format!("Failed to create parent directory: {e}"))?;
        }
    }

    let formatted = apply_eol(content, eol);
    fs::write(file_path, formatted.as_bytes()).map_err(|e| format!("Failed to write file: {e}"))?;

    Ok(FileWriteResult {
        modified_at: read_modified_ms(file_path),
    })
}

#[tauri::command]
pub fn write_markdown_file(
    path: String,
    content: String,
    eol: String,
    watcher: tauri::State<'_, crate::watcher::FileWatcherState>,
) -> Result<FileWriteResult, String> {
    watcher.mark_self_save(Path::new(&path));
    let result = write_markdown_file_inner(&path, &content, &eol)?;
    watcher.mark_self_save(Path::new(&path));
    Ok(result)
}

pub fn strip_verbatim_prefix(path: &Path) -> String {
    let raw = path.to_string_lossy().to_string();
    if let Some(unc) = raw.strip_prefix("\\\\?\\UNC\\") {
        return format!("\\\\{unc}");
    }
    if let Some(stripped) = raw.strip_prefix("\\\\?\\") {
        return stripped.to_string();
    }
    raw
}

pub fn extract_path_args(argv: &[String], cwd: Option<&str>) -> Vec<String> {
    let base_dir = cwd.map(str::trim).filter(|s| !s.is_empty()).map(PathBuf::from);
    let mut resolved = Vec::new();

    for raw in argv.iter().skip(1) {
        let trimmed = raw.trim();
        if trimmed.is_empty() || trimmed.starts_with('-') {
            continue;
        }
        let candidate = PathBuf::from(trimmed);
        let full = if candidate.is_absolute() {
            candidate
        } else if let Some(ref base) = base_dir {
            base.join(candidate)
        } else {
            candidate
        };

        let normalized = if full.exists() {
            fs::canonicalize(&full)
                .map(|c| strip_verbatim_prefix(&c))
                .unwrap_or_else(|_| strip_verbatim_prefix(&full))
        } else {
            strip_verbatim_prefix(&full)
        };
        resolved.push(normalized);
    }

    resolved
}

#[tauri::command]
pub fn get_launch_args() -> Vec<String> {
    let argv: Vec<String> = std::env::args().collect();
    let cwd = std::env::current_dir()
        .ok()
        .map(|dir| dir.to_string_lossy().to_string());
    extract_path_args(&argv, cwd.as_deref())
}

#[tauri::command]
pub fn list_workspace_tree(root_path: String, show_hidden: bool) -> Result<Vec<FileNode>, String> {
    let root = Path::new(&root_path);
    if !root.is_dir() {
        return Err("Workspace path is not a directory".to_string());
    }
    scan_dir(root, show_hidden, 0)
}

#[tauri::command]
pub fn create_entry(path: String, is_dir: bool) -> Result<(), String> {
    let target = Path::new(&path);
    if target.exists() {
        return Err("Entry already exists".to_string());
    }

    if is_dir {
        fs::create_dir_all(target).map_err(|e| format!("Failed to create folder: {e}"))?;
    } else {
        if let Some(parent) = target.parent() {
            if !parent.as_os_str().is_empty() {
                fs::create_dir_all(parent)
                    .map_err(|e| format!("Failed to create parent directory: {e}"))?;
            }
        }
        fs::write(target, b"").map_err(|e| format!("Failed to create file: {e}"))?;
    }

    Ok(())
}

#[tauri::command]
pub fn rename_entry(old_path: String, new_path: String) -> Result<(), String> {
    let src = Path::new(&old_path);
    let dst = Path::new(&new_path);
    if !src.exists() {
        return Err("Source entry does not exist".to_string());
    }
    if dst.exists() {
        return Err("Target entry already exists".to_string());
    }
    fs::rename(src, dst).map_err(|e| format!("Failed to rename entry: {e}"))?;
    Ok(())
}

#[tauri::command]
pub fn delete_entry(path: String) -> Result<(), String> {
    let target = Path::new(&path);
    if !target.exists() {
        return Err("Target entry does not exist".to_string());
    }
    if target.is_dir() {
        fs::remove_dir_all(target).map_err(|e| format!("Failed to delete folder: {e}"))?;
    } else {
        fs::remove_file(target).map_err(|e| format!("Failed to delete file: {e}"))?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    fn temp_path(name: &str) -> std::path::PathBuf {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        std::env::temp_dir().join(format!("mdviewer_test_{nanos}_{name}"))
    }

    #[test]
    fn detects_and_normalizes_eol() {
        assert_eq!(detect_eol("a\nb\n"), "LF");
        assert_eq!(detect_eol("a\r\nb\r\n"), "CRLF");
        assert_eq!(normalize_to_lf("a\r\nb\r\nc"), "a\nb\nc");
    }

    #[test]
    fn apply_eol_avoids_double_cr() {
        assert_eq!(apply_eol("a\r\nb\nc", "CRLF"), "a\r\nb\r\nc");
        assert_eq!(apply_eol("a\r\nb\nc", "LF"), "a\nb\nc");
    }

    #[test]
    fn read_write_roundtrip_preserves_eol() {
        let path = temp_path("sample.md");
        let path_str = path.to_string_lossy().to_string();

        let write_res = write_markdown_file_inner(
            &path_str,
            "# 제목\n\n본문입니다.\n",
            "CRLF",
        )
        .expect("write should succeed");
        assert!(write_res.modified_at > 0);

        let raw_bytes = fs::read_to_string(&path).expect("raw read should succeed");
        assert!(raw_bytes.contains("\r\n"));
        assert!(!raw_bytes.contains("\r\r\n"));

        let read_res = read_markdown_file(path_str).expect("read should succeed");
        assert_eq!(read_res.eol, "CRLF");
        assert_eq!(read_res.content, "# 제목\n\n본문입니다.\n");
        assert!(read_res.name.ends_with("sample.md"));

        let _ = fs::remove_file(&path);
    }

    #[test]
    fn workspace_tree_and_crud_work() {
        let root = temp_path("ws");
        let root_str = root.to_string_lossy().to_string();
        create_entry(root_str.clone(), true).unwrap();

        let sub_dir = root.join("docs");
        let md_file = sub_dir.join("guide.md");
        let hidden_file = root.join(".secret.md");
        let png_file = root.join("ignored.png");

        create_entry(sub_dir.to_string_lossy().to_string(), true).unwrap();
        create_entry(md_file.to_string_lossy().to_string(), false).unwrap();
        create_entry(hidden_file.to_string_lossy().to_string(), false).unwrap();
        fs::write(&png_file, b"png").unwrap();

        let tree = list_workspace_tree(root_str.clone(), false).unwrap();
        assert_eq!(tree.len(), 1);
        assert_eq!(tree[0].name, "docs");
        assert!(tree[0].is_dir);
        assert_eq!(tree[0].children.as_ref().unwrap()[0].name, "guide.md");

        let renamed = sub_dir.join("guide-v2.md");
        rename_entry(
            md_file.to_string_lossy().to_string(),
            renamed.to_string_lossy().to_string(),
        )
        .unwrap();
        assert!(renamed.exists());

        delete_entry(root_str).unwrap();
        assert!(!root.exists());
    }

    #[test]
    fn extract_path_args_filters_flags_resolves_cwd_and_strips_verbatim() {
        let root = temp_path("cli_args");
        fs::create_dir_all(&root).unwrap();
        let note = root.join("readme.md");
        fs::write(&note, b"# hi").unwrap();

        let argv = vec![
            "mdviewer.exe".to_string(),
            "--flag".to_string(),
            "-v".to_string(),
            "   ".to_string(),
            "readme.md".to_string(),
        ];
        let extracted = extract_path_args(&argv, Some(&root.to_string_lossy()));
        assert_eq!(extracted.len(), 1);
        assert!(!extracted[0].starts_with("\\\\?\\"));
        assert!(extracted[0].ends_with("readme.md"));

        assert_eq!(
            strip_verbatim_prefix(Path::new(r"\\?\C:\docs\a.md")),
            r"C:\docs\a.md"
        );
        assert_eq!(
            strip_verbatim_prefix(Path::new(r"\\?\UNC\server\share\a.md")),
            r"\\server\share\a.md"
        );

        let _ = fs::remove_dir_all(&root);
    }
}
