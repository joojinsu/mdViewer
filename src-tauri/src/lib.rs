mod commands;
mod watcher;

use commands::assets::save_image_asset;
use commands::export::{read_file_as_data_uri, write_export_file};
use commands::fs_ops::{
    create_entry, delete_entry, get_launch_args, list_workspace_tree, read_markdown_file,
    rename_entry, write_markdown_file,
};
use commands::search::search_workspace;
use tauri::Manager;
use watcher::{unwatch_file, watch_file, FileWatcherState};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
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
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
