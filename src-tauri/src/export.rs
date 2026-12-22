use super::Documents;
use tauri_plugin_dialog::DialogExt;

fn office_path() -> Option<std::path::PathBuf> {
    #[cfg(target_os = "windows")]
    let paths = [
        r"C:\Program Files\LibreOffice\program\soffice.com",
        r"C:\Program Files (x86)\LibreOffice\program\soffice.com",
    ];
    #[cfg(not(target_os = "windows"))]
    let paths = [
        "/usr/bin/soffice",
        "/usr/local/bin/soffice",
        "/Applications/LibreOffice.app/Contents/MacOS/soffice",
    ];
    paths
        .into_iter()
        .map(std::path::PathBuf::from)
        .find(|p| p.is_file())
}

#[tauri::command]
pub fn office_available() -> bool {
    cfg!(desktop) && office_path().is_some()
}

#[cfg(desktop)]
fn convert(data: &[u8], extension: &str) -> Result<Vec<u8>, String> {
    use std::{
        fs,
        process::{Command, Stdio},
        time::{Duration, Instant},
    };
    let (filter, signature): (&str, &[u8]) = match extension {
        "pdf" => ("pdf:writer_pdf_Export", b"%PDF-"),
        "doc" => ("doc:MS Word 97", b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1"),
        _ => return Err("Unsupported conversion".into()),
    };
    let exe = office_path().ok_or("LibreOffice is required to convert this format.")?;
    let temp = tempfile::tempdir().map_err(|e| e.to_string())?;
    let path = temp.path();
    let profile = tauri::Url::from_directory_path(path.join("profile"))
        .map_err(|_| "Invalid temporary location")?;
    fs::write(path.join("draft.docx"), data).map_err(|e| e.to_string())?;
    let mut child = Command::new(exe)
        .current_dir(path)
        .env_remove("LD_LIBRARY_PATH")
        .arg(format!("-env:UserInstallation={profile}"))
        .args([
            "--headless",
            "--norestore",
            "--convert-to",
            filter,
            "--outdir",
            ".",
            "draft.docx",
        ])
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .map_err(|e| format!("Cannot start LibreOffice: {e}"))?;
    let start = Instant::now();
    loop {
        if let Some(status) = child.try_wait().map_err(|e| e.to_string())? {
            if !status.success() {
                return Err("LibreOffice conversion failed.".into());
            }
            break;
        }
        if start.elapsed() > Duration::from_secs(60) {
            let _ = child.kill();
            let _ = child.wait();
            return Err("LibreOffice conversion timed out.".into());
        }
        std::thread::sleep(Duration::from_millis(80));
    }
    let bytes = fs::read(path.join(format!("draft.{extension}")))
        .map_err(|_| "LibreOffice did not produce an output file.")?;
    if !bytes.starts_with(signature) {
        return Err("Invalid converted file.".into());
    }
    Ok(bytes)
}

#[cfg(desktop)]
fn destination(
    mut path: std::path::PathBuf,
    ext: &str,
    docs: &Documents,
) -> Result<std::path::PathBuf, String> {
    if path.extension().is_none() {
        path.set_extension(ext);
        if path.exists() {
            return Err(
                "Select the existing file with its extension to confirm replacement.".into(),
            );
        }
    }
    if !path
        .extension()
        .is_some_and(|e| e.eq_ignore_ascii_case(ext))
    {
        return Err(format!("Choose a filename ending in .{ext}."));
    }
    if let Ok(actual) = path.canonicalize() {
        let list = docs.0.lock().map_err(|_| "Document registry unavailable")?;
        if list
            .iter()
            .filter_map(|doc| doc.as_path())
            .any(|p| p.canonicalize().ok().as_ref() == Some(&actual))
        {
            return Err("Choose a different destination from the original Markdown file.".into());
        }
    }
    Ok(path)
}

#[tauri::command]
pub async fn export_copy(
    app: tauri::AppHandle,
    docs: tauri::State<'_, Documents>,
    name: String,
    extension: String,
    data: Vec<u8>,
) -> Result<Option<String>, String> {
    let ext = extension.as_str();
    if !matches!(
        ext,
        "md" | "markdown" | "tex" | "html" | "txt" | "docx" | "doc" | "pdf"
    ) {
        return Err("Unknown export format.".into());
    }
    let suggested = std::path::Path::new(&name)
        .file_name()
        .and_then(|n| n.to_str())
        .ok_or("Invalid file name")?;
    let Some(target) = app
        .dialog()
        .file()
        .add_filter(ext.to_uppercase(), &[ext])
        .set_file_name(suggested)
        .blocking_save_file()
    else {
        return Ok(None);
    };
    #[cfg(desktop)]
    {
        let path = destination(target.into_path().map_err(|e| e.to_string())?, ext, &docs)?;
        let output = if matches!(ext, "pdf" | "doc") {
            convert(&data, ext)?
        } else {
            data
        };
        super::replace(&path, None, &output)?;
        Ok(Some(
            path.file_name()
                .unwrap_or_default()
                .to_string_lossy()
                .into_owned(),
        ))
    }
    #[cfg(mobile)]
    {
        use std::io::Write;
        use tauri_plugin_fs::FsExt;
        let _ = docs;
        if matches!(ext, "pdf" | "doc") {
            return Err("Desktop conversion required.".into());
        }
        let mut options = tauri_plugin_fs::OpenOptions::new();
        options.write(true).truncate(true);
        let mut file = app.fs().open(target, options).map_err(|e| e.to_string())?;
        file.write_all(&data)
            .and_then(|_| file.flush())
            .map_err(|e| e.to_string())?;
        Ok(Some(name))
    }
}

#[cfg(all(test, desktop))]
mod tests {
    use super::*;
    #[test]
    fn export_cannot_replace_registered_markdown() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("draft.md");
        std::fs::write(&path, "source").unwrap();
        let docs = Documents::default();
        super::super::register(
            &docs,
            tauri_plugin_dialog::FilePath::Path(path.clone()),
            vec![],
        )
        .unwrap();
        assert!(destination(path.clone(), "html", &docs).is_err());
        assert!(destination(path.clone(), "md", &docs).is_err());
        assert!(destination(dir.path().join("draft"), "md", &docs).is_err());
        assert_eq!(
            destination(dir.path().join("copy"), "pdf", &docs).unwrap(),
            dir.path().join("copy.pdf")
        );
        assert_eq!(std::fs::read_to_string(path).unwrap(), "source");
    }
}
