# Glyphra changes

## Unreleased

- Added New file and New folder to the desktop folder tree, for the root and every subfolder. Creation never replaces an existing item. The tree now lists folders without Markdown files too.
- Kept the library tabs, folder button and note filter in place while a long folder scrolls. Open notes sits above the folder and Tags stays at the bottom. The tree uses compact rows with chevrons, indent guides and natural name order.
- Added user, build and contribution guides, a Markdown example, project screenshots, fair-use guidance and direct dependency license notices.

## 0.3.0

- Added six palettes, theme and editor preferences, keyboard remapping, searchable emoji and configurable autosave with external-change checks.
- Added print and export to Markdown, plain text, HTML, TeX, DOCX and optional LibreOffice conversion for PDF and DOC. Exports keep the current file and dirty state intact.

## 0.2.0

- Redesigned both layouts with compact toolbars, reading statistics, collapsible panels, persistent appearance preferences and F9 focus mode. Added task toggles, live list and link formatting, tags, daily notes, templates and tab-local version snapshots.
- Added a scoped desktop folder picker, tree, note filtering, breadcrumbs and relative Markdown navigation. Hidden files and symlinks are skipped.
- Added local fenced code highlighting, KaTeX, sandboxed Mermaid previews, footnotes, task lists, callouts, YAML properties and folder-relative raster images. Remote images stay disabled.
- Added undoable YAML property insertion. Verified equations and sandboxed diagrams under Linux WebKitGTK.

## 0.1.0

- Established the project under GPL-3.0-only.
- Added a source-preserving CodeMirror engine, inert Markdown preview and UTF-8 fidelity tests.
- Added Workspace and Minimalist layouts, Live, Source and Split modes, configurable typography, a resizable sidebar and Chrome interaction tests.
- Added local Markdown open, save and download, tabs, heading navigation and find/replace.
- Added CI and simulated storage tests for failed writes, external conflicts, Save As and dirty tab protection.
- Added standalone Tauri 2 packaging, native file dialogs and desktop writes through a temporary file with stale-content checks. Added Windows NSIS and Android ARM64 debug build recipes pending target validation.
