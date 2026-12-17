use crate::commands::fs_ops::is_supported_doc_file;
use serde::Serialize;
use std::fs;
use std::path::Path;

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct SearchMatch {
    pub file_path: String,
    pub file_name: String,
    pub line: usize,
    pub preview: String,
}

const MAX_SEARCH_RESULTS: usize = 300;
const MAX_SEARCH_DEPTH: usize = 12;
const IGNORED_DIRS: [&str; 4] = [".git", "node_modules", "target", "dist"];

fn search_dir(
    dir: &Path,
    needle: &str,
    case_sensitive: bool,
    depth: usize,
    results: &mut Vec<SearchMatch>,
) {
    if depth > MAX_SEARCH_DEPTH || results.len() >= MAX_SEARCH_RESULTS {
        return;
    }

    let entries = match fs::read_dir(dir) {
        Ok(e) => e,
        Err(_) => return,
    };

    for entry_res in entries {
        if results.len() >= MAX_SEARCH_RESULTS {
            break;
        }
        let entry = match entry_res {
            Ok(e) => e,
            Err(_) => continue,
        };
        let path = entry.path();
        let name = entry.file_name().to_string_lossy().to_string();

        if IGNORED_DIRS.contains(&name.as_str()) || name.starts_with('.') {
            continue;
        }

        if path.is_dir() {
            search_dir(&path, needle, case_sensitive, depth + 1, results);
        } else if is_supported_doc_file(&path) {
            let file_path_str = path.to_string_lossy().to_string();
            let name_matches = if case_sensitive {
                name.contains(needle)
            } else {
                name.to_lowercase().contains(needle)
            };

            if name_matches {
                results.push(SearchMatch {
                    file_path: file_path_str.clone(),
                    file_name: name.clone(),
                    line: 0,
                    preview: name.clone(),
                });
            }

            if let Ok(content) = fs::read_to_string(&path) {
                for (idx, line_text) in content.lines().enumerate() {
                    if results.len() >= MAX_SEARCH_RESULTS {
                        break;
                    }
                    let matched = if case_sensitive {
                        line_text.contains(needle)
                    } else {
                        line_text.to_lowercase().contains(needle)
                    };
                    if matched {
                        let snippet: String = line_text.trim().chars().take(160).collect();
                        results.push(SearchMatch {
                            file_path: file_path_str.clone(),
                            file_name: name.clone(),
                            line: idx + 1,
                            preview: snippet,
                        });
                    }
                }
            }
        }
    }
}

#[tauri::command]
pub fn search_workspace(
    root_path: String,
    query: String,
    case_sensitive: bool,
) -> Result<Vec<SearchMatch>, String> {
    let trimmed = query.trim();
    if trimmed.is_empty() {
        return Ok(Vec::new());
    }

    let root = Path::new(&root_path);
    if !root.is_dir() {
        return Err("Workspace path is not a directory".to_string());
    }

    let needle = if case_sensitive {
        trimmed.to_string()
    } else {
        trimmed.to_lowercase()
    };

    let mut results = Vec::new();
    search_dir(root, &needle, case_sensitive, 0, &mut results);
    Ok(results)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    #[test]
    fn searches_filenames_and_lines_respecting_case() {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let root = std::env::temp_dir().join(format!("mdviewer_search_test_{nanos}"));
        fs::create_dir_all(&root).unwrap();
        fs::write(root.join("AlphaGuide.md"), "# Heading\nAlpha token\nalpha lower\n").unwrap();

        let insensitive = search_workspace(
            root.to_string_lossy().to_string(),
            "alpha".to_string(),
            false,
        )
        .unwrap();
        assert_eq!(insensitive.len(), 3); // filename + 2 lines

        let sensitive = search_workspace(
            root.to_string_lossy().to_string(),
            "Alpha".to_string(),
            true,
        )
        .unwrap();
        assert_eq!(sensitive.len(), 2); // filename + line 2

        let _ = fs::remove_dir_all(&root);
    }
}
