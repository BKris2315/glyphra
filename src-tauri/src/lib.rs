mod export;
mod workspace;
use serde::Serialize;
use std::{io::Write, sync::Mutex};
use tauri_plugin_dialog::{DialogExt, FilePath};
use tauri_plugin_fs::FsExt;

// The renderer can only refer to files chosen through the native picker.
#[derive(Default)]
struct Documents(Mutex<Vec<FilePath>>);

#[derive(Serialize)]
struct Document {
    #[serde(rename = "canOverwrite")]
    can_overwrite: bool,
    id: usize,
    name: String,
    bytes: Vec<u8>,
}

fn register(docs: &Documents, path: FilePath, bytes: Vec<u8>) -> Result<Document, String> {
    let name = path
        .as_path()
        .and_then(|p| p.file_name())
        .and_then(|n| n.to_str())
        .unwrap_or("Document.md")
        .to_string();
    let mut list = docs.0.lock().map_err(|_| "Document registry unavailable")?;
    let id = list.len();
    list.push(path);
    Ok(Document {
        id,
        name,
        bytes,
        can_overwrite: cfg!(desktop),
    })
}

#[tauri::command]
async fn open_markdown(
    app: tauri::AppHandle,
    docs: tauri::State<'_, Documents>,
) -> Result<Option<Document>, String> {
    let Some(path) = app
        .dialog()
        .file()
        .add_filter("Markdown", &["md", "markdown"])
        .blocking_pick_file()
    else {
        return Ok(None);
    };
    let bytes = app.fs().read(path.clone()).map_err(|e| e.to_string())?;
    register(&docs, path, bytes).map(Some)
}

#[cfg(desktop)]
fn replace(path: &std::path::Path, expected: Option<&[u8]>, data: &[u8]) -> Result<(), String> {
    use std::fs;
    let err = |e: std::io::Error| e.to_string();
    let mut staged =
        tempfile::NamedTempFile::new_in(path.parent().ok_or("Missing directory")?).map_err(err)?;
    staged.write_all(data).map_err(err)?;
    staged.as_file().sync_all().map_err(err)?;
    if path.try_exists().map_err(err)? {
        let meta = fs::symlink_metadata(path).map_err(err)?;
        if !meta.is_file() || meta.permissions().readonly() {
            return Err("Choose a writable regular file.".into());
        }
        if let Some(original) = expected {
            if fs::read(path).map_err(err)? != original {
                return Err("File changed on disk. Use Save As to keep a separate copy.".into());
            }
        }
        staged
            .as_file()
            .set_permissions(meta.permissions())
            .map_err(err)?;
        staged.persist(path).map_err(|e| e.to_string())?;
    } else {
        if expected.is_some() {
            return Err("File was removed. Use Save As to keep a separate copy.".into());
        }
        staged.persist_noclobber(path).map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
async fn save_markdown(
    app: tauri::AppHandle,
    docs: tauri::State<'_, Documents>,
    id: Option<usize>,
    name: String,
    expected: Option<Vec<u8>>,
    data: Vec<u8>,
) -> Result<Option<Document>, String> {
    #[cfg(desktop)]
    if let Some(id) = id {
        let path = docs
            .0
            .lock()
            .map_err(|_| "Document registry unavailable")?
            .get(id)
            .cloned()
            .ok_or("Unknown document")?;
        replace(
            path.as_path().ok_or("Expected local file")?,
            Some(expected.as_deref().ok_or("Missing original bytes")?),
            &data,
        )?;
        return Ok(Some(Document {
            can_overwrite: true,
            id,
            name,
            bytes: vec![],
        }));
    }

    // Android providers may grant read-only access. Always create a new copy there.
    let suggested = std::path::Path::new(&name)
        .file_name()
        .and_then(|s| s.to_str())
        .unwrap_or("Document.md");
    let Some(path) = app
        .dialog()
        .file()
        .add_filter("Markdown", &["md", "markdown"])
        .set_file_name(suggested)
        .blocking_save_file()
    else {
        return Ok(None);
    };
    #[cfg(desktop)]
    replace(path.as_path().ok_or("Expected local file")?, None, &data)?;
    #[cfg(mobile)]
    {
        let _ = (id, expected);
        let mut options = tauri_plugin_fs::OpenOptions::new();
        options.write(true).truncate(true);
        let mut output = app
            .fs()
            .open(path.clone(), options)
            .map_err(|e| e.to_string())?;
        output.write_all(&data).map_err(|e| e.to_string())?;
        output.flush().map_err(|e| e.to_string())?;
    }
    register(&docs, path, vec![]).map(Some)
}

#[tauri::command]
async fn discard_changes(app: tauri::AppHandle) -> bool {
    app.dialog()
        .message("Discard unsaved changes?")
        .buttons(tauri_plugin_dialog::MessageDialogButtons::OkCancel)
        .blocking_show()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .manage(Documents::default())
        .manage(workspace::Folders::default())
        .invoke_handler(tauri::generate_handler![
            export::export_copy,
            export::office_available,
            workspace::pick_folder,
            workspace::create_entry,
            workspace::read_entry,
            open_markdown,
            save_markdown,
            discard_changes
        ])
        .run(tauri::generate_context!())
        .expect("Glyphra failed to start");
}

#[cfg(all(test, desktop))]
mod tests {
    use super::*;
    #[test]
    fn exact_bytes_and_write_conflicts() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("test.md");
        let raw = b"\xef\xbb\xbf# Title\r\nunknown  \r\n";
        replace(&path, None, raw).unwrap();
        assert_eq!(std::fs::read(&path).unwrap(), raw);
        replace(&path, Some(raw), b"external").unwrap();
        assert!(replace(&path, Some(raw), b"lost").is_err());
        assert_eq!(std::fs::read(&path).unwrap(), b"external");
        std::fs::remove_file(&path).unwrap();
        assert!(replace(&path, Some(raw), b"lost").is_err());
        assert!(!path.exists());
        assert_eq!(dir.path().read_dir().unwrap().count(), 0);
    }
}
