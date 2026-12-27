import { ExportDialog } from './export-dialog'
import { exportBytes, filename, type Extension } from './export'
import { exportCopy } from './native'
import { Preferences, EmojiPicker } from './dialogs'
import { actions, readBindings, binding, type Action } from './shortcuts'
import { Reading } from './reading'
import { addProperty, frontMatter } from './metadata'
import {
  chooseFolder,
  readNote,
  resolve,
  isNote,
  type Location,
  type Folder,
  type Entry,
} from './workspace'
import { Tree } from './tree'
import { confirmDiscard, guardClose, native } from './native'
import React, { useLayoutEffect, useRef, useState, useMemo } from 'react'
import { createRoot } from 'react-dom/client'
import { EditorView } from '@codemirror/view'
import { openSearchPanel, closeSearchPanel } from '@codemirror/search'
import {
  Feather,
  FileText,
  Plus,
  FolderOpen,
  Save,
  SaveAll,
  PanelLeft,
  PanelRight,
  Maximize2,
  Search,
  Settings2,
  Smile,
  Download,
  Code,
  Columns2,
  PenLine,
  X,
  ChevronRight,
  LayoutPanelLeft,
  BookOpen,
  Clock3,
  History,
  Hash,
  Files,
  CalendarDays,
  LayoutTemplate,
} from 'lucide-react'
import { PropertyForm, Tool, Toolbar, Group, wrap } from './controls'
import { usePreference, useOptions } from './preferences'
import { changeMode, createState, editorOptions } from './editor'
import { outline, render } from './preview'
import { plain } from './document'
import * as files from './files'
import './style.css'
import './dialogs.css'

const welcome = `# Welcome to Glyphra

A quiet place to write, with **plain Markdown** at its heart.

## Start writing

Click a line to reveal its formatting. Try *italics*, **bold** or a little \`inline code\`. Everything you type stays on this device.

> Good writing begins with a single, imperfect sentence.

## Find your rhythm

- Choose **Live** to write with formatting.
- Switch to **Source** to see every character.
- Use **Split** to read alongside your draft.

## Make it yours

Open **Preferences** to choose a color scheme, set shortcuts or enable autosave. Try **F8** for minimalist mode and **F9** to focus.

Use the smile button to insert emoji, or **Export** to share a copy.
`

function tab(
  name: string,
  text = '',
  extra: Partial<Awaited<ReturnType<typeof files.read>>> = {},
) {
  return {
    name,
    text,
    ...extra,
    state: createState(text),
    format: extra.format ?? plain,
    location: undefined as Location | undefined,
    opened: new Date(),
    versions: [] as { label: string; time: Date; text: string }[],
    saved: text,
    scroll: 0,
    saving: false,
    paused: false,
    changedAt: Date.now(),
  }
}
type Tab = ReturnType<typeof tab>
const modes = ['Live', 'Source', 'Split'] as const
function App() {
  const [folder, setFolder] = useState<Folder>()
  const [tabs, setTabs] = useState(() => [tab('Welcome.md', welcome)])
  const [doc, select] = useState(tabs[0])
  const [mode, setMode] = useState<(typeof modes)[number]>('Live')
  const [minimal, setMinimal] = usePreference<boolean>('minimal', false)
  const [focus, setFocus] = useState(false)
  const [options, setOptions] = useOptions()
  const {
    toolbar,
    status,
    theme,
    palette,
    font,
    size,
    width,
    spacing,
    autosave,
  } = options
  const [mapping, storeMapping] = usePreference<string>('shortcuts', '')
  const keys = useMemo(() => readBindings(mapping), [mapping])
  const [panel, show] = useState<'preferences' | 'emoji' | 'export'>()
  function dismiss() {
    show(undefined)
    requestAnimationFrame(() => view.current?.focus())
  }
  const [right, setRight] = useState(() => innerWidth >= 1024)
  const [label, setLabel] = useState('')
  const [templates, setTemplates] = useState(false)
  const [tag, filterTag] = useState('')
  const [query, filter] = useState('')
  const [side, setSide] = useState(() => innerWidth > 900)
  const [message, notify] = useState('')
  const [revision, refresh] = useState(0)
  const host = useRef<HTMLDivElement>(null)
  const view = useRef<EditorView | null>(null)
  const latestTabs = useRef(tabs)
  latestTabs.current = tabs
  useLayoutEffect(
    () => guardClose(() => latestTabs.current.some((t) => t.text !== t.saved)),
    [],
  )
  const current = useRef(doc)
  const counter = useRef(0)
  const metadata = useMemo(() => frontMatter(doc.text), [doc.text])
  const headings = useMemo(() => outline(doc.text), [doc.text])
  const preview = useMemo(
    () => (mode === 'Split' ? render(doc.text) : ''),
    [mode, doc.text],
  )
  useLayoutEffect(() => {
    const editor = new EditorView({
      parent: host.current!,
      state: doc.state,
      dispatchTransactions(trs, v) {
        v.update(trs)
        const active = current.current
        active.state = v.state
        if (trs.some((t) => t.docChanged)) {
          active.changedAt = Date.now()
          active.text = v.state.doc.toString()
          notify('')
          refresh((n) => n + 1)
        }
      },
    })
    view.current = editor
    return () => editor.destroy()
  }, [])
  useLayoutEffect(() => {
    const v = view.current!
    if (current.current !== doc) {
      current.current.scroll = v.scrollDOM.scrollTop
      current.current = doc
      v.setState(doc.state)
      v.scrollDOM.scrollTop = doc.scroll
      notify('')
      setLabel('')
    }
    v.dispatch({ effects: changeMode(mode === 'Live') })
    v.focus()
  }, [doc, mode])
  useLayoutEffect(() => {
    document
      .querySelector('.tabs .chosen')
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    view.current?.requestMeasure()
  }, [minimal, focus, side, right, doc, toolbar, status])
  useLayoutEffect(() => {
    const v = view.current!
    v.dispatch({ effects: editorOptions(options) })
    v.requestMeasure()
  }, [doc, options])
  const words = doc.text.match(/\S+/g)?.length ?? 0
  const dirty = doc.saved !== doc.text
  const tags = useMemo(() => {
    const index = new Map<string, Tab[]>()
    for (const t of tabs) {
      const unique = new Set(
        Array.from(
          t.text.matchAll(/(?:^|\s)#([\p{L}\p{N}_-]+)/gu),
          (m) => m[1],
        ),
      )
      for (const value of frontMatter(t.text)?.fields.tags?.split(',') ?? []) {
        const tag = value.trim().replace(/^#/, '')
        if (tag) unique.add(tag)
      }
      for (const key of unique) index.set(key, [...(index.get(key) ?? []), t])
    }
    return index
  }, [tabs, revision])
  function version(t: Tab, title: string, text = t.text) {
    t.versions.unshift({ label: title, time: new Date(), text })
    refresh((n) => n + 1)
  }
  function toggleFocus() {
    closeSearchPanel(view.current!)
    notify('')
    show(undefined)
    setFocus((x) => !x)
    view.current?.focus()
  }
  function add(next: Tab) {
    setTabs((old) => [...old, next])
    select(next)
    if (innerWidth <= 900) setSide(false)
  }
  function blank() {
    return tab('Untitled-' + ++counter.current + '.md')
  }
  async function close(item: Tab) {
    if (item.saving) {
      notify('Saving ' + item.name + '…')
      return
    }
    if (item.saved !== item.text && !(await confirmDiscard(item.name))) return
    const rest = tabs.filter((t) => t !== item)
    if (!rest.length) rest.push(blank())
    setTabs(rest)
    if (item === doc) select(rest[rest.length - 1])
  }
  function report(e: unknown) {
    if (!(e instanceof DOMException && e.name === 'AbortError'))
      notify(String(e))
  }
  async function openEntry(folder: Folder, entry: Entry) {
    try {
      const existing = tabs.find((t) => t.location?.entry === entry)
      if (existing) {
        select(existing)
        if (innerWidth <= 900) setSide(false)
        return
      }
      const data = await readNote(entry)
      add({ ...tab(data.name, data.text, data), location: { folder, entry } })
    } catch (e) {
      report(e)
    }
  }
  async function createEntry(
    folder: Folder,
    parent: string,
    name: string,
    directory: boolean,
  ) {
    try {
      const entry = await folder.create!(parent, name, directory)
      // Open tabs share the same index, so only the wrapper is replaced.
      setFolder((old) =>
        old?.entries === folder.entries ? { ...folder } : old,
      )
      if (entry) await openEntry(folder, entry)
      else notify('Created folder ' + name)
      return true
    } catch (e) {
      report(e)
      return false
    }
  }
  async function pickFolder() {
    try {
      const chosen = await chooseFolder()
      if (chosen) {
        setFolder(chosen)
        filter('')
      }
    } catch (e) {
      report(e)
    }
  }
  async function open() {
    try {
      const data = await files.open()
      add(tab(data.name, data.text, data))
    } catch (e) {
      report(e)
    }
  }
  async function exportDraft(ext: Extension) {
    const data = exportBytes(doc.text, doc.name, doc.format, ext)
    const result = await exportCopy(filename(doc.name, ext), ext, data)
    if (result) notify(result)
  }
  function printDraft() {
    const paper = document.createElement('article')
    paper.id = 'print-draft'
    paper.innerHTML = render(doc.text)
    document.getElementById('print-draft')?.remove()
    document.body.append(paper)
    dismiss()
    window.addEventListener('afterprint', () => paper.remove(), { once: true })
    requestAnimationFrame(() => requestAnimationFrame(() => window.print()))
  }
  async function save(as = false, target = doc, auto = false) {
    if (auto && target === current.current && view.current?.composing) {
      target.changedAt = Date.now()
      refresh((n) => n + 1)
      return
    }
    if (target.saving || !latestTabs.current.includes(target)) return
    target.saving = true
    const snapshot = target.text
    try {
      const result = await files.save(target, snapshot, as)
      if (result) {
        if (target.saved !== snapshot)
          version(
            target,
            auto ? 'Before autosave' : 'Before save',
            target.saved,
          )
        if (as) target.location = undefined
        Object.assign(target, result, { saved: snapshot, paused: false })
        if (!auto) notify('Saved ' + result.name)
      } else notify('Download requested. Check your copy before closing.')
    } catch (error) {
      if (auto) {
        target.paused = true
        notify('Autosave paused for ' + target.name + '. ' + String(error))
      } else report(error)
    } finally {
      target.saving = false
      refresh((n) => n + 1)
    }
  }
  useLayoutEffect(() => {
    if (!autosave) return
    const timers = tabs
      .filter(
        (t) =>
          !t.paused &&
          !t.saving &&
          t.saved !== t.text &&
          (t.handle || t.canOverwrite),
      )
      .map((t) => {
        const after = Math.max(0, t.changedAt + autosave * 1000 - Date.now())
        return window.setTimeout(() => void save(false, t, true), after)
      })
    return () => timers.forEach((timer) => clearTimeout(timer))
  }, [tabs, revision, autosave])
  useLayoutEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (panel || e.isComposing || e.defaultPrevented) return
      if (e.key === 'Escape') {
        if (focus) setFocus(false)
        else if (innerWidth <= 900) {
          setSide(false)
          setRight(false)
        }
        return
      }
      if ((e.target as HTMLElement).matches('input,select,textarea')) return
      const combo = binding(e)
      const action = combo && actions.find((name) => keys[name] === combo)
      if (!action) return
      const handlers: Record<Action, () => void> = {
        'New document': () => add(blank()),
        'Open file': open,
        Save: () => save(),
        'Save As': () => save(true),
        'Find and replace': () => openSearchPanel(view.current!),
        Bold: () => wrap(view.current!, '**', '**'),
        Italic: () => wrap(view.current!, '*', '*'),
        'Switch layout': () => setMinimal(!minimal),
        'Focus mode': toggleFocus,
        Preferences: () => show('preferences'),
        Emoji: () => show('emoji'),
        Export: () => show('export'),
        Print: printDraft,
      }
      e.preventDefault()
      e.stopPropagation()
      handlers[action]()
    }
    function warn(e: BeforeUnloadEvent) {
      if (tabs.some((t) => t.text !== t.saved)) {
        e.preventDefault()
        e.returnValue = true
      }
    }
    window.addEventListener('keydown', onKey, true)
    if (!native) window.addEventListener('beforeunload', warn)
    return () => {
      window.removeEventListener('keydown', onKey, true)
      window.removeEventListener('beforeunload', warn)
    }
  })
  return (
    <main
      className={
        (minimal ? 'minimal' : 'workspace') + (focus ? ' focused' : '')
      }
      data-theme={theme}
      data-palette={palette}
      style={
        {
          '--spacing': spacing,
          '--font':
            font +
            ', "Noto Color Emoji", "Segoe UI Emoji", "Apple Color Emoji"',
          '--size': size + 'px',
          '--width': width + 'px',
        } as React.CSSProperties
      }
    >
      {!minimal && !focus && side && (
        <aside className="library">
          <header>
            <Feather />
            Glyphra
            <div className="space" />
            <Tool label="Hide sidebar" action={() => setSide(false)}>
              <PanelLeft />
            </Tool>
          </header>
          <div className="library-switch">
            <Tool
              label="Notes"
              active={!templates}
              action={() => setTemplates(false)}
            >
              <Files />
              Notes
            </Tool>
            <Tool
              label="Daily note"
              action={() => {
                const date = new Date().toLocaleDateString('sv-SE')
                const existing = tabs.find((t) => t.name === date + '.md')
                if (existing) select(existing)
                else
                  add({ ...tab(date + '.md', '# ' + date + '\n\n'), saved: '' })
              }}
            >
              <CalendarDays />
              Daily
            </Tool>
            <Tool
              label="Templates"
              active={templates}
              action={() => setTemplates(true)}
            >
              <LayoutTemplate />
              Templates
            </Tool>
          </div>
          {templates ? (
            <Group title="Templates">
              {Object.entries({
                'Meeting notes':
                  '## Attendees\n\n- \n\n## Decisions\n\n## Actions\n\n- [ ] ',
                'Project plan':
                  '## Goal\n\n## Milestones\n\n- [ ] First draft\n- [ ] Review',
                Journal: '## Today\n\n## Reflections\n\n## Tomorrow',
              }).map(([name, body]) => (
                <button
                  className="file"
                  key={name}
                  onClick={() => {
                    add({
                      ...tab(name + '.md', '# ' + name + '\n\n' + body + '\n'),
                      saved: '',
                    })
                    setTemplates(false)
                  }}
                >
                  <LayoutTemplate />
                  {name}
                </button>
              ))}
            </Group>
          ) : (
            <>
              <button className="pick-folder" onClick={pickFolder}>
                <FolderOpen />
                Open folder
              </button>
              <div className="filter">
                <Search />
                <input
                  placeholder="Filter notes"
                  aria-label="Filter notes"
                  value={query}
                  onChange={(e) => filter(e.target.value)}
                />
              </div>
              {folder && (
                <Group title={folder.name}>
                  <Tree
                    folder={folder}
                    active={doc.location?.entry}
                    query={query}
                    open={(entry) => openEntry(folder, entry)}
                    create={(parent, name, directory) =>
                      createEntry(folder, parent, name, directory)
                    }
                  />
                </Group>
              )}
              <Group title="Open notes" count={tabs.length}>
                {tabs
                  .filter(
                    (t) =>
                      t.name.toLowerCase().includes(query.toLowerCase()) &&
                      (!tag || tags.get(tag)?.includes(t)),
                  )
                  .map((t) => (
                    <button
                      className="file"
                      key={tabs.indexOf(t)}
                      aria-pressed={doc === t}
                      onClick={() => {
                        select(t)
                        if (innerWidth <= 900) setSide(false)
                      }}
                    >
                      <FileText />
                      <span>{t.name}</span>
                      {t.saved !== t.text && '•'}
                    </button>
                  ))}
              </Group>
              <div className="space" />
              <Group title="Tags" count={tags.size}>
                {tag && (
                  <button onClick={() => filterTag('')}>
                    <X />
                    Clear filter
                  </button>
                )}
                {!tags.size && <p>Add #tags to your notes.</p>}
                {Array.from(tags, ([key, notes]) => (
                  <button
                    key={key}
                    className="file"
                    aria-pressed={tag === key}
                    onClick={() => filterTag(tag === key ? '' : key)}
                  >
                    <Hash />
                    <span>{key}</span>
                    <small>{notes.length}</small>
                  </button>
                ))}
              </Group>
            </>
          )}
        </aside>
      )}
      <section>
        {!focus && (
          <>
            <nav>
              {!minimal && !side && (
                <Tool
                  label="Show sidebar"
                  action={() => {
                    setSide(true)
                    if (innerWidth <= 900) setRight(false)
                  }}
                >
                  <PanelLeft />
                </Tool>
              )}
              {minimal ? (
                <div className="title">
                  <Feather />
                  <span>{doc.name}</span>
                  {dirty ? ' •' : ''}
                  <small> — Glyphra</small>
                </div>
              ) : (
                <div className="tabs">
                  {tabs.map((t, i) => (
                    <div className={t === doc ? 'chosen' : ''} key={i}>
                      <button onClick={() => select(t)} title={t.name}>
                        <FileText />
                        <span>{t.name}</span>
                        {t.saved !== t.text && ' •'}
                      </button>
                      <Tool label={'Close ' + t.name} action={() => close(t)}>
                        <X />
                      </Tool>
                    </div>
                  ))}
                </div>
              )}
              <Tool label="New document" action={() => add(blank())}>
                <Plus />
              </Tool>
              <div className="space" />
              <Tool label="Open file" action={open}>
                <FolderOpen />
              </Tool>
              <Tool label="Export" action={() => show('export')}>
                <Download />
              </Tool>
              <Tool label="Save As" action={() => save(true)}>
                <SaveAll />
              </Tool>
              <Tool label="Save" action={() => save()}>
                <Save />
              </Tool>
              <i />
              <Tool
                label={minimal ? 'Workspace' : 'Minimalist'}
                action={() => setMinimal(!minimal)}
              >
                {minimal ? <LayoutPanelLeft /> : <BookOpen />}
              </Tool>
              {!minimal && (
                <Tool
                  label="Document details"
                  active={right}
                  action={() => {
                    setRight(!right)
                    if (innerWidth <= 900) setSide(false)
                  }}
                >
                  <PanelRight />
                </Tool>
              )}
            </nav>
            <div className="bar">
              <Tool label="Insert emoji" action={() => show('emoji')}>
                <Smile />
              </Tool>
              {toolbar && <Toolbar editor={() => view.current!} />}
              <div className="space" />
              <div className="modes">
                {modes.map((m, i) => (
                  <Tool
                    key={m}
                    label={m}
                    active={mode === m}
                    action={() => setMode(m)}
                  >
                    {[<PenLine />, <Code />, <Columns2 />][i]}
                  </Tool>
                ))}
              </div>
              <i />
              <Tool
                label="Find and replace"
                action={() => openSearchPanel(view.current!)}
              >
                <Search />
              </Tool>
              <Tool label="Preferences" action={() => show('preferences')}>
                <Settings2 />
              </Tool>
              <Tool
                label={
                  keys['Focus mode']
                    ? 'Focus mode (' + keys['Focus mode'] + ')'
                    : 'Focus mode'
                }
                action={toggleFocus}
              >
                <Maximize2 />
              </Tool>
            </div>
            {!minimal && (
              <div className="crumb">
                {doc.location
                  ? [
                      doc.location.folder.name,
                      ...doc.location.entry.path.split('/').slice(0, -1),
                    ].join('  /  ')
                  : 'Open notes'}{' '}
                <ChevronRight />
                {doc.name}
              </div>
            )}
          </>
        )}
        {focus && (
          <button
            className="leave"
            onClick={toggleFocus}
            aria-label="Exit focus mode"
          >
            Exit focus · Esc
          </button>
        )}
        {panel === 'export' && (
          <ExportDialog
            name={doc.name}
            close={dismiss}
            submit={exportDraft}
            print={printDraft}
          />
        )}
        {panel === 'preferences' && (
          <Preferences
            value={options}
            set={setOptions}
            keys={keys}
            change={(next) => storeMapping(JSON.stringify(next))}
            close={dismiss}
          />
        )}
        {panel === 'emoji' && (
          <EmojiPicker
            close={dismiss}
            insert={(symbol) => {
              const v = view.current!
              v.dispatch(v.state.replaceSelection(symbol), {
                userEvent: 'input',
                scrollIntoView: true,
              })
              dismiss()
            }}
          />
        )}
        <div className={'pages ' + mode}>
          <div className="editor" ref={host} />
          {mode === 'Split' && (
            <Reading
              html={preview}
              location={doc.location}
              onNote={(ref) => {
                const entry = doc.location && resolve(doc.location, ref)
                if (entry && doc.location && isNote(entry.path))
                  openEntry(doc.location.folder, entry)
                else
                  notify(
                    'Open the containing folder and select a linked Markdown document.',
                  )
              }}
            />
          )}
        </div>
        {message && (
          <div role="status">
            {message}
            <Tool label="Dismiss" action={() => notify('')}>
              <X />
            </Tool>
          </div>
        )}
        {!focus && status && (
          <footer>
            <b className={dirty ? 'dirty' : ''} />
            {dirty
              ? doc.paused
                ? 'Autosave paused'
                : 'Unsaved changes'
              : doc.bytes
                ? 'Saved'
                : 'In memory'}
            <i />
            {words.toLocaleString()} words{' '}
            <span>{doc.text.length.toLocaleString()} characters</span>
            <span>{Math.max(1, Math.ceil(words / 220))} min read</span>
            <div className="space" />
            <span>UTF-8</span>
            {doc.format.newline === '\n' ? 'LF' : 'CRLF'}
          </footer>
        )}
      </section>
      {!focus && !minimal && right && (
        <aside className="inspector">
          <div className="row inspector-head">
            Document
            <div className="space" />
            <Tool label="Hide details" action={() => setRight(false)}>
              <X />
            </Tool>
          </div>
          <Group title="Properties">
            <dl>
              {metadata &&
                Object.entries(metadata.fields).map(([key, value]) => (
                  <React.Fragment key={key}>
                    <dt>{key}</dt>
                    <dd>{value}</dd>
                  </React.Fragment>
                ))}
              <dt>Opened</dt>
              <dd>
                {doc.opened.toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </dd>
              <dt>Format</dt>
              <dd>Markdown</dd>
              <dt>Encoding</dt>
              <dd>UTF-8{doc.format.bom ? ' BOM' : ''}</dd>
              <dt>Lines</dt>
              <dd>{doc.state.doc.lines}</dd>
            </dl>
            <PropertyForm
              key={tabs.indexOf(doc)}
              insert={(key, value) => {
                const changes = addProperty(doc.text, key, value)
                view.current!.dispatch({ changes, userEvent: 'input' })
                view.current!.focus()
              }}
            />
          </Group>
          <Group title="Outline" count={headings.length}>
            {!headings.length && <p>No headings yet.</p>}
            {headings.map((h) => (
              <button
                className="outline"
                key={h.line}
                style={{ paddingLeft: 8 + 12 * (h.level - 1) }}
                onClick={() => {
                  const v = view.current!
                  v.dispatch({
                    selection: { anchor: v.state.doc.line(h.line).from },
                    scrollIntoView: true,
                  })
                  v.focus()
                  if (innerWidth <= 900) setRight(false)
                }}
              >
                {h.title || 'Untitled heading'}
              </button>
            ))}
          </Group>
          <div className="space" />
          <Group title="History" count={doc.versions.length}>
            <form
              className="row"
              onSubmit={(e) => {
                e.preventDefault()
                version(doc, label.trim() || 'Snapshot')
                setLabel('')
              }}
            >
              <input
                aria-label="Version label"
                placeholder="Label (optional)"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
              />
              <button title="Save version" aria-label="Save version">
                <History />
                Save
              </button>
            </form>
            <p>Kept until this tab closes.</p>
            {doc.versions.map((item, i) => (
              <button
                key={i}
                className="file"
                title="Open as a new draft"
                onClick={() =>
                  add({ ...tab('Copy of ' + doc.name, item.text), saved: '' })
                }
              >
                <Clock3 />
                <span>{item.label}</span>
                <small>
                  {item.time.toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </small>
              </button>
            ))}
          </Group>
        </aside>
      )}
    </main>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
