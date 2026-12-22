# Working on Glyphra

- Keep Markdown authoritative. Test exact bytes and failure paths before changing file operations. Never save rendered output over source.
- Keep layout and editing mode orthogonal. Preserve history, selection and IME behavior.
- Keep platform capabilities out of editor components. Treat document content as untrusted. No telemetry or remote content by default.
- Use strict TypeScript, local assets and open-source dependencies. Review licenses and lock versions. Ask before major architectural changes or proprietary dependencies.
- Test each milestone, update the changelog and make focused commits. Identify untested targets explicitly.
