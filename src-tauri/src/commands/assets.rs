use serde::Serialize;
use std::fs;
use std::path::{Path, PathBuf};

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct SavedAssetResult {
    pub relative_path: String,
    pub abs_path: String,
}

fn sanitize_asset_dir(raw: &str) -> String {
    let normalized = raw.replace('\\', "/");
    let cleaned: Vec<&str> = normalized
        .split('/')
        .map(str::trim)
        .filter(|seg| !seg.is_empty() && *seg != "." && *seg != "..")
        .collect();

    if cleaned.is_empty() {
        "assets".to_string()
    } else {
        cleaned.join("/")
    }
}

fn sanitize_file_name(raw: &str) -> String {
    let candidate = Path::new(raw)
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_default();

    let filtered: String = candidate
        .chars()
        .map(|ch| {
            if ch.is_alphanumeric() || ch == '-' || ch == '_' || ch == '.' {
                ch
            } else {
                '-'
            }
        })
        .collect();

    let trimmed = filtered.trim_matches('.');
    if trimmed.is_empty() {
        "image.png".to_string()
    } else {
        trimmed.to_string()
    }
}

fn unique_file_path(dir: &Path, file_name: &str) -> (PathBuf, String) {
    let initial = dir.join(file_name);
    if !initial.exists() {
        return (initial, file_name.to_string());
    }

    let path = Path::new(file_name);
    let stem = path
        .file_stem()
        .map(|s| s.to_string_lossy().to_string())
        .unwrap_or_else(|| "image".to_string());
    let ext = path
        .extension()
        .map(|e| format!(".{}", e.to_string_lossy()))
        .unwrap_or_default();

    for idx in 1..10_000 {
        let candidate_name = format!("{stem}-{idx}{ext}");
        let candidate_path = dir.join(&candidate_name);
        if !candidate_path.exists() {
            return (candidate_path, candidate_name);
        }
    }

    (initial, file_name.to_string())
}

#[tauri::command]
pub fn save_image_asset(
    doc_path: String,
    asset_dir_name: String,
    file_name: String,
    bytes: Vec<u8>,
) -> Result<SavedAssetResult, String> {
    let doc = Path::new(&doc_path);
    let doc_dir = doc
        .parent()
        .filter(|p| !p.as_os_str().is_empty())
        .ok_or_else(|| "Document has no parent directory".to_string())?;

    let safe_dir = sanitize_asset_dir(&asset_dir_name);
    let safe_name = sanitize_file_name(&file_name);

    let asset_dir = doc_dir.join(&safe_dir);
    fs::create_dir_all(&asset_dir)
        .map_err(|e| format!("Failed to create asset directory: {e}"))?;

    let (target_path, final_name) = unique_file_path(&asset_dir, &safe_name);
    fs::write(&target_path, &bytes)
        .map_err(|e| format!("Failed to write asset file: {e}"))?;

    let relative_path = format!("{safe_dir}/{final_name}");
    Ok(SavedAssetResult {
        relative_path,
        abs_path: target_path.to_string_lossy().to_string(),
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    fn temp_dir_path(name: &str) -> PathBuf {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        std::env::temp_dir().join(format!("mdviewer_asset_test_{nanos}_{name}"))
    }

    #[test]
    fn saves_asset_with_posix_relative_path_and_dedupes() {
        let dir = temp_dir_path("doc");
        fs::create_dir_all(&dir).unwrap();
        let doc_path = dir.join("note.md");
        fs::write(&doc_path, "# note").unwrap();

        let first = save_image_asset(
            doc_path.to_string_lossy().to_string(),
            "../assets/".to_string(),
            "shot 1.png".to_string(),
            vec![1, 2, 3],
        )
        .unwrap();
        assert_eq!(first.relative_path, "assets/shot-1.png");
        assert!(Path::new(&first.abs_path).exists());

        let second = save_image_asset(
            doc_path.to_string_lossy().to_string(),
            "assets".to_string(),
            "shot 1.png".to_string(),
            vec![4, 5, 6],
        )
        .unwrap();
        assert_eq!(second.relative_path, "assets/shot-1-1.png");
        assert!(Path::new(&second.abs_path).exists());

        let _ = fs::remove_dir_all(&dir);
    }
}
