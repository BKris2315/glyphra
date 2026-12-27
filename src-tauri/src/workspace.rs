use super::{register, Document, Documents};
use serde::Serialize;
use std::{
    fs,
    path::{Path, PathBuf},
    sync::Mutex,
};
#[cfg(desktop)]
use tauri_plugin_dialog::DialogExt;

// The renderer refers to scanned files and folders by position, never by path.
#[derive(Default)]
struct Index {
    dirs: Vec<PathBuf>,
    files: Vec<PathBuf>,
}
#[derive(Default)]
pub struct Folders(Mutex<Vec<Index>>);
#[derive(Serialize)]
pub struct Folder {
    id: usize,
    name: String,
    dirs: Vec<String>,
    paths: Vec<String>,
}
#[derive(Serialize)]
pub struct Created {
    index: usize,
    path: String,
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

fn relative(root: &Path, path: &Path) -> String {
    path.strip_prefix(root)
        .unwrap_or(path)
        .to_string_lossy()
        .replace('\\', "/")
}

// Accept a single name that works on every target and stays visible in the index.
fn check_name(name: &str) -> Result<(), String> {
    if name.is_empty() {
        return Err("Enter a name.".into());
    }
    if name.starts_with('.') || name == "node_modules" {
        return Err("Hidden names and node_modules are not shown in the library.".into());
    }
    if name.contains(|c: char| c.is_control() || "/\\:*?\"<>|".contains(c)) {
        return Err("Names cannot contain / \\ : * ? \" < > |".into());
    }
    if name.ends_with(['.', ' ']) {
        return Err("Names cannot end with a dot or space.".into());
    }
    let stem = name
        .split('.')
        .next()
        .unwrap_or_default()
        .trim_end()
        .to_ascii_uppercase();
    let numbered = ["COM", "LPT"].iter().any(|device| {
        stem.strip_prefix(device)
            .is_some_and(|n| n.chars().count() == 1 && n.contains(|c| "123456789¹²³".contains(c)))
    });
    if numbered
        || matches!(
            stem.as_str(),
            "CON" | "PRN" | "AUX" | "NUL" | "CONIN$" | "CONOUT$"
        )
    {
        return Err("This name is reserved on Windows.".into());
    }
    Ok(())
}

// Never replaces an existing file or folder.
fn create(
    index: &mut Index,
    parent: usize,
    name: &str,
    directory: bool,
) -> Result<Created, String> {
    check_name(name)?;
    let root = index.dirs.first().ok_or("Unknown folder")?.clone();
    let dir = index.dirs.get(parent).ok_or("Unknown folder")?;
    if !dir.canonicalize().is_ok_and(|p| p == *dir) || !dir.is_dir() {
        return Err("The folder has moved. Reopen this folder.".into());
    }
    let mut path = dir.join(name);
    if !directory && !markdown(&path) {
        path = dir.join(format!("{name}.md"));
    }
    let result = if directory {
        fs::create_dir(&path)
    } else {
        fs::OpenOptions::new()
            .write(true)
            .create_new(true)
            .open(&path)
            .map(drop)
    };
    result.map_err(|e| match e.kind() {
        std::io::ErrorKind::AlreadyExists => format!(
            "{} already exists.",
            path.file_name().unwrap_or_default().to_string_lossy()
        ),
        _ => e.to_string(),
    })?;
    let created = relative(&root, &path);
    let list = if directory {
        &mut index.dirs
    } else {
        &mut index.files
    };
    list.push(path);
    Ok(Created {
        index: list.len() - 1,
        path: created,
    })
}

#[cfg(desktop)]
fn scan(root: &Path) -> Result<Index, String> {
    let mut files = vec![];
    let mut dirs = vec![root.to_path_buf()];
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
                dirs.push(path.clone());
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
    dirs.sort(); // The root sorts first.
    Ok(Index { dirs, files })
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
        let index = scan(&root)?;
        let names = |list: &[PathBuf]| list.iter().map(|p| relative(&root, p)).collect();
        let (dirs, paths) = (names(&index.dirs), names(&index.files));
        let mut list = folders.0.lock().map_err(|_| "Folder unavailable")?;
        let id = list.len();
        list.push(index);
        Ok(Some(Folder {
            id,
            name: root
                .file_name()
                .unwrap_or_default()
                .to_string_lossy()
                .into_owned(),
            dirs,
            paths,
        }))
    }
}

#[tauri::command]
pub async fn create_entry(
    folders: tauri::State<'_, Folders>,
    folder: usize,
    parent: usize,
    name: String,
    directory: bool,
) -> Result<Created, String> {
    let mut list = folders.0.lock().map_err(|_| "Folder unavailable")?;
    let index = list.get_mut(folder).ok_or("Unknown folder")?;
    create(index, parent, &name, directory)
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
        .and_then(|folder| folder.files.get(index))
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
    let index = scan(root).unwrap();
    assert_eq!(index.files, [root.join("a.png"), root.join("notes/a.md")]);
}
