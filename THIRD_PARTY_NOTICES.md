# Third-party notices

Glyphra's original work uses [GPL-3.0-only](LICENSE). The following inventory covers direct application dependencies and selected build tools. Their authors retain their respective copyrights. The versioned dependency graphs are in [package-lock.json](package-lock.json) and [Cargo.lock](src-tauri/Cargo.lock).

| Component | Role | Declared license |
| --- | --- | --- |
| React and React DOM | Interface | MIT |
| CodeMirror 6, its editor packages and Lezer Markdown | Text editing and syntax trees | MIT |
| markdown-it and markdown-it-footnote | Markdown preview | MIT |
| highlight.js | Code highlighting | BSD-3-Clause |
| KaTeX and Mermaid | Equations and diagrams | MIT |
| yaml | Front matter | ISC |
| Lucide React | Interface icons | ISC, with MIT notices for Feather-derived portions |
| emojilib | Emoji search keywords | MIT |
| fflate | DOCX packaging | MIT |
| Tauri, its API, CLI, build tools, dialog and filesystem plugins | Native application | Apache-2.0 OR MIT |
| Serde and tempfile | Serialization and temporary files | MIT OR Apache-2.0 |
| TypeScript and Playwright | Type checking and browser testing | Apache-2.0 |
| Vite | Frontend build | MIT |

See the [direct dependency license texts](docs/dependency-licenses.txt) for notices from the installed application packages. System webviews, platform fonts and the optional LibreOffice installation are provided separately.

## Before distributing a build

Review the exact packages, transitive dependencies, embedded fonts, generated assets and platform runtimes included in that build. Preserve required license texts, copyright notices and attributions. The inventory above is a starting point for that review. It does not certify every possible installer configuration.
