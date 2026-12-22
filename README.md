# Glyphra

An offline-first Markdown editor licensed under GPL-3.0-only. No account, telemetry, ads or cloud service. The first milestone targets a local browser so the editing model can be exercised before packaging.

## Architecture decision

Use strict TypeScript and React for the shell. Keep layout (Workspace or Minimalist) independent from presentation (Live, Source or Split). Each tab owns one [CodeMirror 6](https://codemirror.net/) state, including history and selection. Live formatting uses decorations. Split preview uses markdown-it with raw HTML disabled and no remote resources. Only the source buffer can supply bytes to save.

Milkdown and [ProseMirror Markdown](https://prosemirror.net/docs/ref/#markdown) are MIT alternatives for structured rich text. Parsing to a schema and serializing back can change whitespace, delimiters and unrecognized extensions. Prefer source editing even when this limits visual fidelity. Test byte preservation including BOM, trailing spaces and final newlines. Refuse unsupported input instead of silently normalizing it.

Plan [Tauri 2 and Rust](https://v2.tauri.app/start/prerequisites/) for the Windows, Linux and Android shells. System webviews reduce bundled runtime size but require tests across WebView2, WebKitGTK and Android WebView. Keep platform I/O behind adapters, grant access only to selected resources and detect stale writes. On Android use [Storage Access Framework](https://developer.android.com/training/data-storage/shared/documents-files) content URIs and persisted grants. Handle revoked permissions, provider failures and lack of atomic rename. Never assume a URI is a filesystem path.

Initial npm metadata review found MIT for React, CodeMirror, Lezer, markdown-it and Vite, ISC for Lucide, Apache-2.0 for TypeScript and Playwright, and MIT or Apache-2.0 for the Tauri CLI. Review native crates, bundled assets and notices before shipping. No native platform has been validated.

See [ROADMAP.md](ROADMAP.md) for milestones.
