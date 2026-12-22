use super::{register, Document, Documents};
use serde::Serialize;
use std::{
    fs,
    path::{Path, PathBuf},
    sync::Mutex,
};
#[cfg(desktop)]
use tauri_plugin_dialog::DialogExt;

#[derive(Default)]
pub struct Folders(Mutex<Vec<Vec<PathBuf>>>);
#[derive(Serialize)]
pub struct Folder {
    id: usize,
    name: String,
    paths: Vec<String>,
}

fn markdown(path: &Path) -> bool {
    matches!(extension(path).as_str(), "md" | "markdown")
}
fn extension(path: &Path) -> String {
    path.extension()
        .and_then(|v| v.to_str())
        .unwrap_or_default()
        .to_ascii_lowercase()
}

#[cfg(desktop)]
fn scan(root: &Path) -> Result<Vec<PathBuf>, String> {
    let mut files = vec![];
    let mut stack = vec![root.to_path_buf()];
    let mut visited = 0;
    while let Some(dir) = stack.pop() {
        for entry in fs::read_dir(&dir).map_err(|e| e.to_string())? {
            visited += 1;
            if visited > 50000 {
                return Err("Choose a smaller folder (50,000 entries maximum).".into());
            }
            let entry = entry.map_err(|e| e.to_string())?;
            let name = entry.file_name();
            let Some(name) = name.to_str() else { continue };
            if name.starts_with('.') || name == "node_modules" || name.contains('\\') {
                continue;
            }
            let kind = entry.file_type().map_err(|e| e.to_string())?;
            let path = entry.path();
            if kind.is_dir() {
                stack.push(path);
            } else if kind.is_file()
                && (markdown(&path)
                    || matches!(
                        extension(&path).as_str(),
                        "png" | "webp" | "jpg" | "jpeg" | "gif"
                    ))
            {
                files.push(path);
            }
        }
    }
    files.sort();
    Ok(files)
}

#[tauri::command]
pub async fn pick_folder(
    app: tauri::AppHandle,
    folders: tauri::State<'_, Folders>,
) -> Result<Option<Folder>, String> {
    #[cfg(mobile)]
    {
        let _ = (app, folders);
        Err("Folder access is currently desktop only.".into())
    }
    #[cfg(desktop)]
    {
        let Some(path) = app.dialog().file().blocking_pick_folder() else {
            return Ok(None);
        };
        let root = path
            .into_path()
            .map_err(|e| e.to_string())?
            .canonicalize()
            .map_err(|e| e.to_string())?;
        let files = scan(&root)?;
        let paths = files
            .iter()
            .map(|p| {
                p.strip_prefix(&root)
                    .unwrap()
                    .to_string_lossy()
                    .replace('\\', "/")
            })
            .collect();
        let mut list = folders.0.lock().map_err(|_| "Folder unavailable")?;
        let id = list.len();
        list.push(files);
        Ok(Some(Folder {
            id,
            name: root
                .file_name()
                .unwrap_or_default()
                .to_string_lossy()
                .into_owned(),
            paths,
        }))
    }
}

#[tauri::command]
pub async fn read_entry(
    folders: tauri::State<'_, Folders>,
    docs: tauri::State<'_, Documents>,
    folder: usize,
    index: usize,
) -> Result<Document, String> {
    let path = folders
        .0
        .lock()
        .map_err(|_| "Folder unavailable")?
        .get(folder)
        .and_then(|files| files.get(index))
        .cloned()
        .ok_or("Unknown file")?;
    if path.canonicalize().map_err(|e| e.to_string())? != path || !path.is_file() {
        return Err("The file has moved. Reopen this folder.".into());
    }
    if !markdown(&path) && fs::metadata(&path).map_err(|e| e.to_string())?.len() > 8 * 1024 * 1024 {
        return Err("Image exceeds 8 MiB.".into());
    }
    let bytes = fs::read(&path).map_err(|e| e.to_string())?;
    if markdown(&path) {
        register(&docs, tauri_plugin_dialog::FilePath::Path(path), bytes)
    } else {
        Ok(Document {
            can_overwrite: false,
            id: 0,
            name: String::new(),
            bytes,
        })
    }
}

#[test]
#[cfg(desktop)]
fn index_only_visible_documents_and_rasters() {
    let dir = tempfile::tempdir().unwrap();
    let root = dir.path();
    fs::create_dir(root.join("notes")).unwrap();
    for name in ["notes/a.md", "a.png", "test.js", "test.svg", ".private.md"] {
        fs::write(root.join(name), b"").unwrap();
    }
    #[cfg(unix)]
    std::os::unix::fs::symlink(root.join("notes/a.md"), root.join("link.md")).unwrap();
    assert_eq!(
        scan(root).unwrap(),
        [root.join("a.png"), root.join("notes/a.md")]
    );
}
