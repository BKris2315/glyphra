# Glyphra

An offline-first Markdown editor licensed under GPL-3.0-only. No account, telemetry, ads or cloud service. Glyphra runs in its own Tauri window and bundles the editor locally. Users can launch it from their application menu without Node.js, a browser tab or a development server.

## Install on Ubuntu or Debian (x86-64)

The local build is in `releases/Glyphra_0.3.0_amd64.deb`. Generated installers are excluded from Git. From the project root run

```sh
sudo apt install ./releases/Glyphra_0.3.0_amd64.deb
```

Open **Glyphra** from Applications or run `glyphra`. The package manager may need network access for GTK 3 and WebKitGTK 4.1 during installation. Editing is offline. This is an unsigned development build.

## Architecture decision

Use strict TypeScript and React for the shell. Keep layout (Workspace or Minimalist) independent from presentation (Live, Source or Split). Each tab owns one [CodeMirror 6](https://codemirror.net/) state, including history and selection. Live formatting uses decorations. Split preview uses markdown-it with raw HTML disabled and no remote resources. Only the source buffer can supply bytes to save.

Milkdown and [ProseMirror Markdown](https://prosemirror.net/docs/ref/#markdown) are MIT alternatives for structured rich text. Parsing to a schema and serializing back can change whitespace, delimiters and unrecognized extensions. Prefer source editing even when this limits visual fidelity. Test byte preservation including BOM, trailing spaces and final newlines. Refuse unsupported input instead of silently normalizing it.

Use [Tauri 2 and Rust](https://v2.tauri.app/start/prerequisites/) for the Windows, Linux and Android shells. System webviews reduce bundled runtime size but require tests across WebView2, WebKitGTK and Android WebView. Keep platform I/O behind adapters, grant access only to selected resources and detect stale writes. On Android use [Storage Access Framework](https://developer.android.com/training/data-storage/shared/documents-files) content URIs and persisted grants. Handle revoked permissions, provider failures and lack of atomic rename. Never assume a URI is a filesystem path.

Initial npm metadata review found MIT for React, CodeMirror, Lezer, markdown-it and Vite, ISC for Lucide, Apache-2.0 for TypeScript and Playwright, and MIT or Apache-2.0 for the Tauri CLI. Review native crates, bundled assets and notices before shipping. Rust dependencies are locked in src-tauri/Cargo.lock. Metadata includes MIT, Apache-2.0, MPL-2.0 and Unicode-3.0 among others.

See [ROADMAP.md](ROADMAP.md) for milestones.

## Build standalone apps

Install Node 24, npm 11, stable Rust and the [Tauri platform prerequisites](https://v2.tauri.app/start/prerequisites/). Run `npm ci --ignore-scripts`. Use `npm run dev` for the desktop shell. The optional `npm run dev:web` starts the browser test harness.

| Target | Build command | Output under src-tauri |
| --- | --- | --- |
| Debian or Ubuntu | `npm run installer:linux` | `target/release/bundle/deb/*.deb` |
| Windows with WebView2 installed | `npm run installer:windows` | `target/release/bundle/nsis/*.exe` |
| Android ARM64 test package | `npm run installer:android` | `gen/android/app/build/outputs/apk/` |

For Android configure the SDK, NDK and JDK, then run `npm run tauri -- android init --ci` followed by `npm run tauri -- icon src-tauri/glyphra.svg` before building. Generated platform files are ignored. Android currently requests a new document for every save to avoid overwriting provider data. Persistent write grants, device validation and release signing are pending. The Windows build expects the system WebView2 runtime and skips bundling or downloading it.

The manual Standalone installers workflow builds the three targets independently. It has not yet been run. Windows and Android remain unverified.

## Editing

**Workspace** has a note library on the left and document details on the right. Toggle either panel, collapse individual groups or drag a lower inner corner to resize. Use Daily for a dated draft or Templates for meeting notes, a project plan or a journal. The tag filter covers open tabs, including simple YAML tags. Add property inserts a new YAML field as an undoable edit. Edit existing fields in the source.

**Minimalist** keeps the document centered and removes both panels. Appearance remembers theme, font, size, width, toolbar and status bar preferences locally. **Focus** hides the controls in either layout. Press Escape or move the pointer to the upper right to leave focus.

**Live** reveals markup on selected lines. Click a rendered task checkbox to edit its Markdown. Code fences support highlighting for JavaScript, TypeScript, Python, Rust, CSS, HTML/XML, shell, JSON, SQL and YAML. **Source** shows every character. **Split** adds a rendered preview with tables, task lists, callouts, footnotes, YAML properties, dollar-delimited math and Mermaid fences.

Open a folder in Workspace and select a document in its tree to enable relative Markdown links and local PNG, JPEG, GIF and WebP images in Split. The desktop index skips dotfiles, symlinks and node_modules, with a 50,000-entry scan limit. Images are limited to 8 MiB each. Reopen the folder to rescan it. The browser test harness opens folder files as copies.

History saves named snapshots and the previous text on successful saves. Click a snapshot to open a separate draft. Snapshots last only until the original tab closes.

| Shortcut | Action |
| --- | --- |
| F8 | Switch between Workspace and Minimalist |
| F9 | Toggle focus |
| Escape | Exit focus |
| Ctrl/Cmd + , | Preferences |
| Ctrl/Cmd + Shift + E | Search and insert emoji |
| Ctrl/Cmd + Shift + X | Export a copy |
| Ctrl/Cmd + P | Print |
| Ctrl/Cmd + N | New document |
| Ctrl/Cmd + O | Open Markdown |
| Ctrl/Cmd + S | Save |
| Ctrl/Cmd + Shift + S | Save As |
| Ctrl/Cmd + F | Find and replace |
| Ctrl/Cmd + B or I | Wrap selection in bold or italic |
| Ctrl/Cmd + Z | Undo |

### Preferences

Use the sliders icon or Ctrl + comma. Appearance offers Grove, Ocean, Iris, Sepia, Slate and Rose palettes, each with light, dark and system modes. Adjust the typeface, size, line height, page width, toolbar and status bar. Editor controls include spell check through the system webview, wrapping, line numbers and tab width. In Shortcuts, click a binding and press the replacement combination. Backspace clears a mapping. Reset shortcuts restores the defaults. The OS may intercept some combinations.

The smile button opens a searchable offline emoji picker. The selection becomes a Unicode character or sequence in the source and supports undo. Available glyphs depend on the installed fonts.

Autosave defaults to Off. Under Preferences → Editor, choose an idle delay of 2, 5, 15, 30 or 60 seconds. It runs independently for edited tabs with reusable file handles, including inactive tabs. It never prompts for a destination or starts a download. An external change or failed automatic write pauses that tab until a successful manual save. Use Save As to preserve a conflicting copy. Android currently creates copies, so automatic overwrite is unavailable there.

### Export and print

Choose the download icon or Ctrl + Shift + X. Export reads the current draft including unsaved edits. It leaves the tab, undo history, source path and saved state intact.

| Format | Output |
| --- | --- |
| Markdown (.md, .markdown) | Exact current source with original UTF-8 BOM and line endings |
| HTML (.html) | Offline styled HTML with inert links and escaped inline HTML |
| TeX (.tex) | LaTeX source for XeLaTeX or LuaLaTeX with fontspec, tabularx and ulem |
| Word (.docx) | Editable Open XML with text styles, headings and tables |
| Plain text (.txt) | UTF-8 text with tab-separated table cells |
| PDF (.pdf), Word 97–2003 (.doc) | Desktop conversion of a generated DOCX using a local LibreOffice installation |

Direct PDF and DOC export appear disabled if Glyphra cannot locate LibreOffice. The desktop app checks standard system locations such as /usr/bin/soffice on Linux. Each conversion uses a separate temporary directory and user profile. System Print can also offer Save as PDF when available.

Formatted exports simplify some content. Images use alt text, diagram definitions and math remain text, and TeX commands from documents are escaped. Use Markdown to preserve all syntax and front matter. The emoji keyword index (emojilib) and ZIP writer (fflate) are MIT licensed.

### File safety and limits

- Use UTF-8 with consistent LF or CRLF. BOM and trailing whitespace are preserved. Files with NULs, malformed UTF-8, mixed or lone CR endings are refused.
- Where file handles are available, Save checks the last read bytes before writing. A change between that check and the write is still possible. Save As follows the picker’s overwrite confirmation. Other browsers download a copy and keep the dirty flag because completion cannot be verified.
- Close prompts are best effort. Crash recovery is still pending. Manually save new drafts and check the status bar before closing. Remote links and images are inert. Embedded HTML is escaped. Diagram rendering runs in sandboxed frames with local scripts and no network access. Preview renders up to eight Mermaid blocks of up to 12,000 characters, leaving configuration directives and larger diagrams as source.
- Verified the extracted Linux package under virtual X11 on Ubuntu 22.04 with temporary WebKitGTK libraries. Tested opening through the GTK dialog, editing and saving exact bytes. System installation and removal remain untested. Chrome regression tests use simulated handles. The embedded JS bundle triggers a Vite size warning at about 394 kB gzipped.
- KaTeX, Mermaid and markdown-it-footnote are MIT, highlight.js is BSD-3-Clause and yaml is ISC. The khroma package declares MIT in its README. The lockfile also includes BSD-2-Clause, BSD-3-Clause and Python-2.0 metadata. This inventory is not a full distribution notice audit.

## Checks

```sh
npm test
npm run build
cargo test --locked --release --lib --features tauri/custom-protocol --manifest-path src-tauri/Cargo.toml
npx playwright install chromium
npm run e2e
```

To use an existing Chrome installation instead of downloading Chromium, set the CHROME environment variable to its executable path. The browser suite launches the production preview on loopback port 4173.
