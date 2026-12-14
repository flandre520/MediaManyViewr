mod media_info;

use media_info::{MediaInfo, MediaKind};
use std::path::{Path, PathBuf};
use tauri::Manager;

#[tauri::command]
fn scan_folder(app: tauri::AppHandle, path: String) -> Result<Vec<MediaInfo>, String> {
    let dir = PathBuf::from(&path);
    if !dir.is_dir() {
        return Err("所选路径不是有效文件夹".into());
    }

    app.asset_protocol_scope()
        .allow_directory(&dir, true)
        .map_err(|e| format!("无法授权访问该文件夹: {e}"))?;

    let mut items = Vec::new();
    scan_dir(&dir, &mut items);
    items.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()));
    Ok(items)
}

fn scan_dir(dir: &Path, out: &mut Vec<MediaInfo>) {
    let entries = match std::fs::read_dir(dir) {
        Ok(e) => e,
        Err(_) => return,
    };
    for entry in entries.flatten() {
        let ft = match entry.file_type() {
            Ok(t) => t,
            Err(_) => continue,
        };
        let path = entry.path();
        if ft.is_dir() {
            scan_dir(&path, out);
            continue;
        }
        if !ft.is_file() {
            continue;
        }
        let name = entry.file_name().to_string_lossy().into_owned();
        let Some(kind) = media_info::media_kind(&path) else {
            continue;
        };
        if let Ok(meta) = entry.metadata() {
            let animated = kind == MediaKind::Image && media_info::is_animated(&path);
            out.push(MediaInfo {
                path: path.to_string_lossy().into_owned(),
                name,
                size: meta.len(),
                kind,
                animated,
            });
        }
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![scan_folder])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
