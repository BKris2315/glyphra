# Glyphra

**Write locally. Keep your Markdown files.**

Glyphra is a free, open-source Markdown editor for people who want a quiet writing space and a way to manage a folder of notes. It runs in its own desktop window and works offline. No accounts, subscriptions, ads or telemetry.

[User guide](docs/guide.md) · [Build from source](docs/building.md) · [Contributing](CONTRIBUTING.md) · [Changelog](CHANGELOG.md) · [License](LICENSE)

![Glyphra in Workspace mode, with the note library, editor and document outline](docs/images/workspace.png)

## Two layouts, three ways to edit

Press **F8** to switch between the full workspace and a centered writing page. **F9** hides the controls until you press it again or use Escape. Your selection and undo history stay with the document.

| Mode | What you see |
| --- | --- |
| Live | Formatted text with Markdown markers revealed on the active line |
| Source | The exact Markdown you are editing |
| Split | Editable source beside a rendered preview |

Open a folder to follow relative links between notes. Navigate by heading or tag, insert an emoji, or start with a daily note or project template. Split preview supports tables, task lists, footnotes, callouts, equations, Mermaid diagrams and local images.

## Try it

**0.3.0 is a development preview.** The Linux x86-64 build has been exercised on Ubuntu 22.04. Windows and Android have build recipes and still need platform testing.

The repository contains source code. To launch the desktop app, install Node.js 24, npm 11, stable Rust and the [system prerequisites](docs/building.md), then run

```sh
git clone https://github.com/BKris2315/glyphra.git
cd glyphra
npm ci --ignore-scripts
npm run dev
```

For a standalone Debian or Ubuntu installer, run `npm run installer:linux`. The [build guide](docs/building.md) covers installation, other targets and test commands. An installed desktop build needs no Node.js or development server.

Open [the example note](docs/example.md) in Glyphra and try the three modes. **Save a new draft manually first.** Autosave is opt-in. The History panel keeps snapshots only while a tab is open.

## Make it yours

- **Ctrl + ,** opens Preferences. Choose a palette, switch between light and dark themes, adjust typography, enable autosave or remap shortcuts.
- **Ctrl + Shift + E** opens the offline emoji picker.
- **Ctrl + Shift + X** exports a copy as Markdown, HTML, TeX, plain text or DOCX. PDF and legacy DOC export use a local LibreOffice installation. See [format limits](docs/guide.md#export-and-print).

## Join the project

Read the [contribution guide](CONTRIBUTING.md) and [roadmap](ROADMAP.md). Reports with a small example note are especially helpful. See [security reporting](SECURITY.md) for sensitive issues.

Glyphra is licensed under [GNU GPL version 3 only](LICENSE). See [licensing and fair use](FAIR_USE.md) for how that applies to your writing and [third-party notices](THIRD_PARTY_NOTICES.md) for dependency information.
