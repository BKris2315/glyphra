import { confirmDiscard, guardClose, native } from './native'
import React, { useLayoutEffect, useRef, useState, useMemo } from 'react'
import { createRoot } from 'react-dom/client'
import { EditorView } from '@codemirror/view'
import { openSearchPanel } from '@codemirror/search'
import {
  Feather,
  FileText,
  Plus,
  FolderOpen,
  Save,
  SaveAll,
  PanelLeft,
  Maximize2,
  Minimize2,
  Search,
  Settings2,
  Bold,
  Italic,
  Strikethrough,
  Heading2,
  Link2,
  List,
  Code,
  Columns2,
  PenLine,
  X,
  ChevronRight,
  Quote,
  FilePlus2,
} from 'lucide-react'
import { changeMode, createState } from './editor'
import { outline, render } from './preview'
import { plain } from './document'
import * as files from './files'
import './style.css'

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

Open the appearance controls to change the typeface and page width. For fewer distractions, enter minimalist mode with **F8**.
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
    saved: text,
    scroll: 0,
  }
}
type Tab = ReturnType<typeof tab>
const modes = ['Live', 'Source', 'Split'] as const
function Tool({
  label,
  action,
  children,
  active,
}: {
  label: string
  action: () => void
  children: React.ReactNode
  active?: boolean
}) {
  return (
    <button
      aria-label={label}
      title={label}
      aria-pressed={active}
      onMouseDown={(e) => e.preventDefault()}
      onClick={action}
    >
      {children}
    </button>
  )
}

function App() {
  const [tabs, setTabs] = useState(() => [tab('Welcome.md', welcome)])
  const [doc, select] = useState(tabs[0])
  const [mode, setMode] = useState<(typeof modes)[number]>('Live')
  const [minimal, setMinimal] = useState(false)
  const [side, setSide] = useState(() => innerWidth > 760)
  const [settings, showSettings] = useState(false)
  const [theme, setTheme] = useState('system')
  const [font, setFont] = useState('Georgia, serif')
  const [size, setSize] = useState(18)
  const [width, setWidth] = useState(720)
  const [message, notify] = useState('')
  const [, refresh] = useState(0)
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
  const saving = useRef(false)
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
    }
    v.dispatch({ effects: changeMode(mode === 'Live') })
    v.focus()
  }, [doc, mode])
  function add(next: Tab) {
    setTabs((old) => [...old, next])
    select(next)
    if (innerWidth <= 760) setSide(false)
  }
  function blank() {
    return tab('Untitled-' + ++counter.current + '.md')
  }
  async function close(item: Tab) {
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
  async function open() {
    try {
      const data = await files.open()
      add(tab(data.name, data.text, data))
    } catch (e) {
      report(e)
    }
  }
  async function save(as = false) {
    if (saving.current) return
    saving.current = true
    const snapshot = doc.text
    try {
      const result = await files.save(doc, snapshot, as)
      if (result) {
        Object.assign(doc, result, { saved: snapshot })
        refresh((n) => n + 1)
        notify('Saved ' + result.name)
      } else notify('Download requested. Check your copy before closing.')
    } catch (e) {
      report(e)
    } finally {
      saving.current = false
    }
  }
  function format(left: string, right = '', placeholder = 'text') {
    const v = view.current!
    const { from, to } = v.state.selection.main
    const text = v.state.sliceDoc(from, to) || placeholder
    v.dispatch({
      changes: { from, to, insert: left + text + right },
      selection: {
        anchor: from + left.length,
        head: from + left.length + text.length,
      },
      userEvent: 'input',
    })
    v.focus()
  }
  useLayoutEffect(() => {
    function keys(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        showSettings(false)
        setMinimal(false)
        return
      }
      if (e.key === 'F8') {
        e.preventDefault()
        setMinimal((x) => !x)
        return
      }
      if (!(e.ctrlKey || e.metaKey)) return
      const actions: Record<string, () => void> = {
        s: () => save(e.shiftKey),
        o: open,
        b: () => format('**', '**'),
        i: () => format('*', '*'),
        f: () => openSearchPanel(view.current!),
      }
      const action = actions[e.key.toLowerCase()]
      if (Object.hasOwn(actions, e.key.toLowerCase()) && action) {
        e.preventDefault()
        action()
      }
    }
    function warn(e: BeforeUnloadEvent) {
      if (tabs.some((t) => t.text !== t.saved)) {
        e.preventDefault()
        e.returnValue = true
      }
    }
    window.addEventListener('keydown', keys)
    if (!native) window.addEventListener('beforeunload', warn)
    return () => {
      window.removeEventListener('keydown', keys)
      window.removeEventListener('beforeunload', warn)
    }
  })
  return (
    <main
      className={minimal ? 'minimal' : ''}
      data-theme={theme}
      style={
        {
          '--font': font,
          '--size': size + 'px',
          '--width': width + 'px',
        } as React.CSSProperties
      }
    >
      {!minimal && side && (
        <aside>
          <header>
            <Feather size={24} />
            Glyphra
            <Tool label="Hide sidebar" action={() => setSide(false)}>
              <PanelLeft />
            </Tool>
          </header>
          <div className="actions">
            <button onClick={() => add(blank())}>
              <FilePlus2 />
              New
            </button>
            <button onClick={open}>
              <FolderOpen />
              Open
            </button>
          </div>
          <h3>Open files</h3>
          {tabs.map((t, i) => (
            <button
              className="file"
              key={i}
              aria-pressed={doc === t}
              onClick={() => {
                select(t)
                if (innerWidth <= 760) setSide(false)
              }}
            >
              <FileText />
              <span>{t.name}</span>
              {t.text !== t.saved && '•'}
            </button>
          ))}
          <h3>Outline</h3>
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
                if (innerWidth <= 760) setSide(false)
              }}
            >
              {h.title || 'Untitled heading'}
            </button>
          ))}
        </aside>
      )}
      <section>
        {!minimal && (
          <nav>
            {!side && (
              <Tool label="Show sidebar" action={() => setSide(true)}>
                <PanelLeft />
              </Tool>
            )}
            <div className="tabs">
              {tabs.map((t, i) => (
                <div className={t === doc ? 'chosen' : ''} key={i}>
                  <button onClick={() => select(t)}>
                    <FileText />
                    {t.name}
                    {t.saved !== t.text && ' •'}
                  </button>
                  <Tool label={'Close ' + t.name} action={() => close(t)}>
                    <X />
                  </Tool>
                </div>
              ))}
            </div>
            <Tool label="New document" action={() => add(blank())}>
              <Plus />
            </Tool>
            <div className="space" />
            <Tool label="Open file" action={open}>
              <FolderOpen />
            </Tool>
            <Tool label="Save As" action={() => save(true)}>
              <SaveAll />
            </Tool>
            <button className="save" onClick={() => save()}>
              <Save />
              Save
            </button>
          </nav>
        )}
        <div className="bar">
          <div className="modes">
            {modes.map((m, i) => (
              <Tool
                key={m}
                label={m}
                active={mode === m}
                action={() => setMode(m)}
              >
                {[<PenLine />, <Code />, <Columns2 />][i]}
                {m}
              </Tool>
            ))}
          </div>
          {!minimal && (
            <div className="format">
              <Tool label="Heading" action={() => format('## ', '', 'Heading')}>
                <Heading2 />
              </Tool>
              <Tool label="Bold" action={() => format('**', '**')}>
                <Bold />
              </Tool>
              <Tool label="Italic" action={() => format('*', '*')}>
                <Italic />
              </Tool>
              <Tool label="Strikethrough" action={() => format('~~', '~~')}>
                <Strikethrough />
              </Tool>
              <Tool label="Link" action={() => format('[', '](url)')}>
                <Link2 />
              </Tool>
              <Tool label="List" action={() => format('- ')}>
                <List />
              </Tool>
              <Tool label="Quote" action={() => format('> ')}>
                <Quote />
              </Tool>
            </div>
          )}
          <div className="space" />
          <Tool
            label="Find and replace"
            action={() => openSearchPanel(view.current!)}
          >
            <Search />
          </Tool>
          <Tool
            label="Appearance"
            active={settings}
            action={() => showSettings(!settings)}
          >
            <Settings2 />
          </Tool>
          <Tool
            label={minimal ? 'Workspace' : 'Minimalist'}
            action={() => setMinimal(!minimal)}
          >
            {minimal ? <Minimize2 /> : <Maximize2 />}
          </Tool>
        </div>
        {settings && (
          <div className="settings">
            <label>
              Theme
              <select value={theme} onChange={(e) => setTheme(e.target.value)}>
                {['system', 'light', 'dark'].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            <label>
              Typeface
              <select value={font} onChange={(e) => setFont(e.target.value)}>
                {['Georgia, serif', 'system-ui', 'monospace'].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            <label>
              Size {size}px
              <input
                type="range"
                min="14"
                max="26"
                value={size}
                onChange={(e) => setSize(+e.target.value)}
              />
            </label>
            <label>
              Width {width}px
              <input
                type="range"
                min="480"
                max="1100"
                value={width}
                onChange={(e) => setWidth(+e.target.value)}
              />
            </label>
          </div>
        )}
        <div className={'pages ' + mode}>
          <div className="editor" ref={host} />
          {mode === 'Split' && (
            <article dangerouslySetInnerHTML={{ __html: preview }} />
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
        {!minimal && (
          <footer>
            <FileText />
            {doc.name}
            <ChevronRight />
            {doc.saved !== doc.text ? 'Unsaved changes' : 'Markdown'}
            <div className="space" />
            {doc.text.match(/\S+/g)?.length ?? 0} words <span>UTF-8</span>
            {doc.format.newline === '\n' ? 'LF' : 'CRLF'}
          </footer>
        )}
      </section>
    </main>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
