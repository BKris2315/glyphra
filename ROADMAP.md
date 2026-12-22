# Delivery and acceptance checks

The first usable increment covers the editor, both layouts and basic local files. Later milestones require separate validation.

1. Foundation — record stack, license and risks. Check dependency metadata and a clean install.
2. Editor — test byte fidelity, malformed input, undo and inert preview. Exercise live decorations, source and split.
3. Layouts — verify all six combinations, selection and undo, narrow screens and keyboard navigation.
4. Files — test new, open, save, Save As, tabs, heading navigation and find/replace. Follow with folder trees, relative links, recent files, configurable autosave, conflict handling and crash recovery. Simulate failed writes and revoked access.
5. Markdown — run CommonMark and GFM fixtures. Extend tables, tasks, footnotes, local images, highlighted fences, math, Mermaid and YAML. Test isolation and offline rendering.
6. Appearance — verify light, dark and system themes, font and width controls, custom CSS isolation, shortcuts, contrast and focus.
7. Desktop — package Tauri 2 with scoped Rust file operations. Test installers, safe replacement and external changes on Windows and Linux.
8. Android — test SAF grants, process death, virtual keyboard, composition, touch and signed packages on devices.
9. Export — compare Markdown, HTML, print, PDF and clipboard fixtures. Verify escaping and local assets.
10. Release — run CI across targets, benchmark startup, memory and large documents, audit dependencies and notices, verify reproducible builds and publish checksums.

## Current checkpoint

Standalone installers are the delivery target. The editor covers steps 1–3 and portions of steps 4 and 6. Step 7 has a working Linux .deb with native file dialogs and byte-preserving saves. Verify clean installation and removal, Windows NSIS and Android ARM64 builds, persistent Android grants, and device behavior next. The web harness remains available for automated tests. Recovery drafts, folder workspaces, advanced syntax, exports and release validation remain open.
