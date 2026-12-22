# Contributing to Glyphra

Documentation fixes, reproducible bug reports, accessibility improvements and platform testing are welcome. Start with the [user guide](docs/guide.md) and [example note](docs/example.md).

## Report a problem

Search [existing issues](https://github.com/BKris2315/glyphra/issues) first. Include the Glyphra version or commit, operating system, installation method, layout and editing mode. Give numbered steps, the expected result and what happened. Include a small original Markdown sample if it helps. For a save problem, mention line endings and whether another application edited the file.

Remove personal information from screenshots, file paths and logs. Follow the [security reporting guide](SECURITY.md) for sensitive reports.

## Make a change

1. Fork the repository, clone your fork and create a branch with a descriptive name, for example `git switch -c fix/outline-navigation`.
2. Follow the [build guide](docs/building.md) and check the existing behavior. Discuss major architecture changes or proprietary dependencies with maintainers before starting.
3. Keep the patch focused. Add a regression test for a bug, update the relevant guide and record user-visible changes in [the changelog](CHANGELOG.md).
4. Run the [relevant checks](docs/building.md#run-checks). Review `git diff --check` and your staged files. Leave out personal notes, build outputs, credentials and signing keys.
5. Push your branch to your fork and open a pull request against `main`. Describe the problem, how you verified the fix and which platforms remain untested. Include before and after screenshots for visual changes when useful.

## Where to start in the code

| Area | Entry points | What to preserve |
| --- | --- | --- |
| Editing and tabs | `src/main.tsx`, `src/editor.ts` | Layout and editing mode switch independently. Check selection, undo and input method composition. |
| Document storage | `src/document.ts`, `src/files.ts`, `src/native.ts`, `src-tauri/src/lib.rs` | Markdown is authoritative. Test exact bytes and failure paths before changing file operations. |
| Folder access | `src-tauri/src/workspace.rs` | Keep platform access outside editor components and respect folder boundaries. |
| Preview and export | `src/preview.ts`, `src/export.ts`, `src-tauri/src/export.rs` | Treat documents as untrusted. Keep remote content off by default. Never write rendered output over the source. |

Use strict TypeScript and local assets. Keep Glyphra free of telemetry. For new dependencies, prefer open-source packages, review license compatibility, commit the lockfile changes and update [third-party notices](THIRD_PARTY_NOTICES.md).

## Licensing

Submit work you have the right to contribute under [GPL-3.0-only](LICENSE). Identify third-party material, its source and license, and preserve required notices. See [licensing and fair use](FAIR_USE.md) for guidance on example documents.
