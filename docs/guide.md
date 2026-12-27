# Using Glyphra

[Home](../README.md) · [Build and install](building.md) · [Example note](example.md)

## Your first note

1. Choose **New document** or press **Ctrl + N**. Type a heading such as `# Field notes` and a paragraph.
2. Press **Ctrl + S**. Choose a location and a name ending in `.md`. Check the status bar for **Saved**.
3. Switch between Live, Source and Split with the pen, code and split-pane icons. These are three views of the same text.
4. To explore local links, use **Open folder** and choose the repository's `docs` directory. Open `example.md` from the tree and follow the guide link in Split.

## Layout and editing

**Workspace** has a note library on the left and document details on the right. Toggle either panel, collapse individual groups or drag a lower inner corner to resize. Use Daily for a dated draft or Templates for meeting notes, a project plan or a journal. The tag filter covers open tabs, including simple YAML tags. Add property inserts a new YAML field as an undoable edit. Edit existing fields in the source.

**Minimalist** keeps the document centered and removes both panels. Preferences remember theme, font, size, width, toolbar and status bar preferences locally. **Focus** hides the controls in either layout. Press Escape or move the pointer to the upper right to leave focus.

**Live** reveals markup on selected lines. Click a rendered task checkbox to edit its Markdown. Code fences support highlighting for JavaScript, TypeScript, Python, Rust, CSS, HTML/XML, shell, JSON, SQL and YAML. **Source** shows every character. **Split** adds a rendered preview with tables, task lists, callouts, footnotes, YAML properties, dollar-delimited math and Mermaid fences.

![A centered document in Minimalist mode](images/minimalist.png)

## Folders and history

Open a folder in Workspace and select a document in its tree to enable relative Markdown links and local PNG, JPEG, GIF and WebP images in Split. The desktop index skips dotfiles, symlinks and node_modules, with a 50,000-entry scan limit. Images are limited to 8 MiB each. Reopen the folder to rescan it. The browser test harness opens folder files as copies.

In the desktop app, use the **New file** and **New folder** buttons beside the folder name to add to the top level. Hover over a folder, or move keyboard focus to it, for the same buttons inside that folder. Type a name and press Enter, or press Escape to cancel. A file without a Markdown extension gets `.md`, and the new empty note opens in a tab. An existing file or folder is never replaced. Names that are hidden or that Windows does not allow are refused on every platform so that a library stays portable.

History saves named snapshots and the previous text on successful saves. Click a snapshot to open a separate draft. Snapshots last only until the original tab closes.

## Keyboard shortcuts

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

## Preferences

Use the sliders icon or Ctrl + comma. Appearance offers Grove, Ocean, Iris, Sepia, Slate and Rose palettes, each with light, dark and system modes. Adjust the typeface, size, line height, page width, toolbar and status bar. Editor controls include spell check through the system webview, wrapping, line numbers and tab width. In Shortcuts, click a binding and press the replacement combination. Backspace clears a mapping. Reset shortcuts restores the defaults. The OS may intercept some combinations.

The smile button opens a searchable offline emoji picker. The selection becomes a Unicode character or sequence in the source and supports undo. Available glyphs depend on the installed fonts.

Autosave defaults to Off. Under Preferences → Editor, choose an idle delay of 2, 5, 15, 30 or 60 seconds. It runs independently for edited tabs with reusable file handles, including inactive tabs. It never prompts for a destination or starts a download. An external change or failed automatic write pauses that tab until a successful manual save. Use Save As to preserve a conflicting copy. Android currently creates copies, so automatic overwrite is unavailable there.

## Export and print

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

Formatted exports simplify some content. Images use alt text, diagram definitions and math remain text, and TeX commands from documents are escaped. Use Markdown to preserve all syntax and front matter.

## File safety and limits

- Use UTF-8 with consistent LF or CRLF. BOM and trailing whitespace are preserved. Files with NULs, malformed UTF-8, mixed or lone CR endings are refused.
- Where file handles are available, Save checks the last read bytes before writing. A change between that check and the write is still possible. Save As follows the picker’s overwrite confirmation. Other browsers download a copy and keep the dirty flag because completion cannot be verified.
- Close prompts are best effort. Crash recovery is still pending. Manually save new drafts and check the status bar before closing. Remote links and images are inert. Embedded HTML is escaped. Diagram rendering runs in sandboxed frames with local scripts and no network access. Preview renders up to eight Mermaid blocks of up to 12,000 characters, leaving configuration directives and larger diagrams as source.
