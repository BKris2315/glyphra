# Glyphra

An offline-first Markdown editor licensed under GPL-3.0-only. No account, telemetry, ads or cloud service. The first milestone targets a local browser so the editing model can be exercised before packaging.

## Architecture decision

Use strict TypeScript and React for the shell. Keep layout (Workspace or Minimalist) independent from presentation (Live, Source or Split). Each tab owns one [CodeMirror 6](https://codemirror.net/) state, including history and selection. Live formatting uses decorations. Split preview uses markdown-it with raw HTML disabled and no remote resources. Only the source buffer can supply bytes to save.

Milkdown and [ProseMirror Markdown](https://prosemirror.net/docs/ref/#markdown) are MIT alternatives for structured rich text. Parsing to a schema and serializing back can change whitespace, delimiters and unrecognized extensions. Prefer source editing even when this limits visual fidelity. Test byte preservation including BOM, trailing spaces and final newlines. Refuse unsupported input instead of silently normalizing it.

Plan [Tauri 2 and Rust](https://v2.tauri.app/start/prerequisites/) for the Windows, Linux and Android shells. System webviews reduce bundled runtime size but require tests across WebView2, WebKitGTK and Android WebView. Keep platform I/O behind adapters, grant access only to selected resources and detect stale writes. On Android use [Storage Access Framework](https://developer.android.com/training/data-storage/shared/documents-files) content URIs and persisted grants. Handle revoked permissions, provider failures and lack of atomic rename. Never assume a URI is a filesystem path.

Initial npm metadata review found MIT for React, CodeMirror, Lezer, markdown-it and Vite, ISC for Lucide, Apache-2.0 for TypeScript and Playwright, and MIT or Apache-2.0 for the Tauri CLI. Review native crates, bundled assets and notices before shipping. No native platform has been validated.

See [ROADMAP.md](ROADMAP.md) for milestones.

## Run the browser MVP

Use Node 24 and npm 11. The first install needs registry access or a populated cache.

```sh
npm ci --ignore-scripts
npm run dev
```

Open the local address printed by Vite. For an offline production build run `npm run build` then `npm run preview`. Keep the local server running. There is no hosted service or service worker.

Use F8 to toggle layouts. Live reveals formatting markers on the active line. Source shows the full text. Split adds a read-only preview. Drag the sidebar's lower right edge to resize it. Appearance controls apply to this session.

| Shortcut | Action |
| --- | --- |
| Ctrl/Cmd + O | Open Markdown |
| Ctrl/Cmd + S | Save |
| Ctrl/Cmd + Shift + S | Save As |
| Ctrl/Cmd + F | Find and replace |
| Ctrl/Cmd + B or I | Wrap selection in bold or italic |
| Ctrl/Cmd + Z | Undo |

### File safety and limits

- Use UTF-8 with consistent LF or CRLF. BOM and trailing whitespace are preserved. Files with NULs, malformed UTF-8, mixed or lone CR endings are refused.
- Where file handles are available, Save checks the last read bytes before writing. A change between that check and the write is still possible. Save As follows the picker’s overwrite confirmation. Other browsers download a copy and keep the dirty flag because completion cannot be verified.
- Close prompts are best effort. There is no crash recovery or autosave yet. Save frequently. Live view covers common inline formatting and headings. Split supports tables and strikethrough. Links are inert, images show alt text and embedded HTML is escaped.
- Verified locally with Chrome on Linux, including a narrow viewport. Browser tests simulate file handles. Real picker dialogs, other engines, native builds and Android devices remain unverified. The initial production JS bundle is about 313 kB gzipped and triggers Vite's size warning.
- The lockfile also includes BSD-2-Clause, BSD-3-Clause and Python-2.0 metadata. This inventory is not a full distribution notice audit.

## Checks

```sh
npm test
npm run build
npx playwright install chromium
npm run e2e
```

To use an existing Chrome installation instead of downloading Chromium, set the CHROME environment variable to its executable path. The browser suite launches the production preview on loopback port 4173.
