mod commands;
mod watcher;

use commands::assets::save_image_asset;
use commands::export::{read_file_as_data_uri, write_export_file};
use commands::fs_ops::{
    create_entry, delete_entry, get_launch_args, list_workspace_tree, read_markdown_file,
    rename_entry, write_markdown_file,
};
use commands::search::search_workspace;
use tauri::{Emitter, Manager};
use watcher::{unwatch_file, watch_file, FileWatcherState};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let app = tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, argv, cwd| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.show();
                let _ = window.set_focus();
            }
            let paths = commands::fs_ops::extract_path_args(&argv, Some(&cwd));
            if !paths.is_empty() {
                let _ = app.emit(
                    "single-instance-args",
                    serde_json::json!({ "paths": paths }),
                );
            }
        }))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            app.manage(FileWatcherState::new_with_app(app.handle().clone()));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            read_markdown_file,
            write_markdown_file,
            get_launch_args,
            list_workspace_tree,
            create_entry,
            rename_entry,
            delete_entry,
            save_image_asset,
            search_workspace,
            watch_file,
            unwatch_file,
            write_export_file,
            read_file_as_data_uri
        ])
        .build(tauri::generate_context!())
        .expect("error while building tauri application");

    app.run(|_app, _event| {
        #[cfg(any(target_os = "macos", target_os = "ios"))]
        if let tauri::RunEvent::Opened { urls } = _event {
            let paths: Vec<String> = urls
                .into_iter()
                .filter_map(|url| url.to_file_path().ok())
                .map(|path| commands::fs_ops::strip_verbatim_prefix(&path))
                .collect();
            if !paths.is_empty() {
                let _ = _app.emit(
                    "single-instance-args",
                    serde_json::json!({ "paths": paths }),
                );
            }
        }
    });
}
