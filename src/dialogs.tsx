import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { X, Check, Sun, Moon, Monitor, Search } from 'lucide-react'
import { actions, defaults, binding, type Action } from './shortcuts'
import { initial, type Options } from './preferences'
import { Tool } from './controls'

export function Modal({
  title,
  close,
  children,
}: {
  title: string
  close: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const el = ref.current!
    el.showModal()
    el.querySelector<HTMLInputElement>(
      "input[aria-label='Search emoji']",
    )?.focus()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="dialog-content">
        <div className="row dialog-heading">
          <strong>{title}</strong>
          <div className="space" />
          <Tool label="Close dialog" action={close}>
            <X />
          </Tool>
        </div>
        {children}
      </div>
    </dialog>
  )
}

function Shortcuts({
  keys,
  change,
}: {
  keys: typeof defaults
  change: (keys: typeof defaults) => void
}) {
  const [pending, capture] = useState<Action>()
  const [error, warn] = useState('')
  return (
    <>
      <p>
        Click a shortcut, then press Ctrl or Cmd with a key, or a function key.
        Backspace clears it. Some keys are reserved by your system.
      </p>
      {error && <p role="alert">{error}</p>}
      {actions.map((a) => (
        <div key={a} className="row binding">
          {a}
          <div className="space" />
          <button
            aria-label={'Map ' + a}
            aria-pressed={a === pending}
            onClick={() => {
              capture(a)
              warn('')
            }}
            onBlur={() => capture(undefined)}
            onKeyDown={(e) => {
              if (pending !== a || ['Tab', 'Escape'].includes(e.key)) return
              e.preventDefault()
              if (['Control', 'Shift', 'Meta', 'Alt'].includes(e.key)) return
              const value = binding(e)
              if (!value && e.key !== 'Backspace') {
                warn(
                  'Use Ctrl or Cmd with a letter, number or comma, or use F1–F12.',
                )
                return
              }
              const taken = actions.find(
                (other) => other !== a && value && keys[other] === value,
              )
              if (taken) {
                warn(value + ' is assigned to ' + taken + '.')
                return
              }
              if (
                [
                  'Ctrl+C',
                  'Ctrl+V',
                  'Ctrl+X',
                  'Ctrl+Z',
                  'Ctrl+Y',
                  'Ctrl+A',
                  'Ctrl+Shift+Z',
                ].includes(value)
              ) {
                warn('That shortcut is reserved for editing.')
                return
              }
              change({ ...keys, [a]: value })
              capture(undefined)
              warn('')
            }}
          >
            {pending === a ? 'Press keys…' : keys[a] || 'Unassigned'}
          </button>
        </div>
      ))}
      <button
        className="reset"
        onClick={() => {
          change(defaults)
          warn('')
        }}
      >
        Reset shortcuts
      </button>
    </>
  )
}

export function Preferences({
  value,
  set,
  keys,
  change,
  close,
}: {
  value: Options
  set: (patch: Partial<Options>) => void
  keys: typeof defaults
  change: (keys: typeof defaults) => void
  close: () => void
}) {
  const [tab, go] = useState('Appearance')
  function toggle(key: keyof Options, label: string) {
    return (
      <label>
        {label}
        <input
          type="checkbox"
          checked={Boolean(value[key])}
          onChange={() => set({ [key]: !value[key] })}
        />
      </label>
    )
  }
  function slider(
    key: 'size' | 'width' | 'spacing',
    label: string,
    min: number,
    max: number,
    step: number,
  ) {
    return (
      <label>
        {label}
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value[key]}
          onChange={(e) => set({ [key]: e.target.valueAsNumber })}
        />
        <output>
          {value[key]}
          {key === 'spacing' ? '' : ' px'}
        </output>
      </label>
    )
  }
  return (
    <Modal title="Preferences" close={close}>
      <div className="prefs-nav">
        {['Appearance', 'Editor', 'Shortcuts'].map((t) => (
          <button key={t} aria-pressed={tab === t} onClick={() => go(t)}>
            {t}
          </button>
        ))}
      </div>
      <div className="options">
        {tab === 'Appearance' ? (
          <>
            <h4>Theme</h4>
            <div className="theme-row">
              {['system', 'light', 'dark'].map((t, i) => (
                <button
                  key={t}
                  aria-pressed={value.theme === t}
                  onClick={() => set({ theme: t })}
                >
                  {[<Monitor />, <Sun />, <Moon />][i]}
                  {t}
                </button>
              ))}
            </div>
            <h4>Color scheme</h4>
            <div className="palettes">
              {['Grove', 'Ocean', 'Iris', 'Sepia', 'Slate', 'Rose'].map(
                (name) => (
                  <button
                    key={name}
                    data-palette={name}
                    aria-pressed={value.palette === name}
                    onClick={() => set({ palette: name })}
                  >
                    <b /> {name} {value.palette === name && <Check />}
                  </button>
                ),
              )}
            </div>
            <label>
              Typeface
              <select
                value={value.font}
                onChange={(e) => set({ font: e.target.value })}
              >
                {[
                  'Georgia, serif',
                  'system-ui',
                  'monospace',
                  'Palatino, serif',
                  'Arial, sans-serif',
                ].map((font) => (
                  <option key={font}>{font}</option>
                ))}
              </select>
            </label>
            {slider('size', 'Font size', 12, 32, 1)}
            {slider('spacing', 'Line height', 1.2, 2.2, 0.02)}
            {slider('width', 'Page width', 420, 1200, 20)}
            {toggle('toolbar', 'Formatting toolbar')}
            {toggle('status', 'Status bar')}
            <button
              className="reset"
              onClick={() =>
                set({
                  theme: initial.theme,
                  palette: initial.palette,
                  font: initial.font,
                  spacing: initial.spacing,
                  width: initial.width,
                  size: initial.size,
                  toolbar: true,
                  status: true,
                })
              }
            >
              Reset appearance
            </button>
          </>
        ) : tab === 'Editor' ? (
          <>
            <h4>Writing</h4>
            {toggle('spell', 'Spell check')}
            {toggle('wrap', 'Wrap long lines')}
            {toggle('lines', 'Line numbers')}
            <label>
              Tab width
              <select
                value={value.tabs}
                onChange={(e) => set({ tabs: Number(e.target.value) })}
              >
                {[2, 4, 8].map((n) => (
                  <option key={n} value={n}>
                    {n} spaces
                  </option>
                ))}
              </select>
            </label>
            <h4>Files</h4>
            <label>
              Autosave
              <select
                value={value.autosave}
                onChange={(e) => set({ autosave: Number(e.target.value) })}
              >
                {[0, 2, 5, 15, 30, 60].map((n) => (
                  <option key={n} value={n}>
                    {n ? 'After ' + n + ' seconds' : 'Off'}
                  </option>
                ))}
              </select>
            </label>
            <p>
              After typing stops, save changed files that already have a
              writable destination. New drafts need a first manual save.
              Autosave pauses if the file changes on disk or a write fails.
            </p>
          </>
        ) : (
          <Shortcuts keys={keys} change={change} />
        )}
      </div>
    </Modal>
  )
}

export function EmojiPicker({
  insert,
  close,
}: {
  insert: (symbol: string) => void
  close: () => void
}) {
  const [query, filter] = useState('')
  const [limit, more] = useState(96)
  const [items, setItems] = useState<[string, string[]][]>([])
  useLayoutEffect(() => {
    void import('emojilib').then((data) =>
      setItems(Object.entries(data.default)),
    )
  }, [])
  const terms = query.trim().toLowerCase().replaceAll(':', '').split(/\s+/)
  const matches = items.filter(([emoji, keywords]) =>
    terms.every(
      (t) => emoji === t || keywords.some((k) => k.toLowerCase().includes(t)),
    ),
  )
  return (
    <Modal title="Insert emoji" close={close}>
      <div className="filter">
        <Search />
        <input
          autoFocus
          aria-label="Search emoji"
          placeholder="Search emoji by name or keyword"
          value={query}
          onChange={(e) => {
            filter(e.target.value)
            more(96)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && matches.length) insert(matches[0][0])
          }}
        />
      </div>
      <div className="options">
        <div className="emoji-grid">
          {matches.slice(0, limit).map(([emoji, names]) => (
            <button
              key={emoji}
              title={names[0].replaceAll('_', ' ')}
              aria-label={names[0].replaceAll('_', ' ')}
              onClick={() => insert(emoji)}
            >
              {emoji}
            </button>
          ))}
        </div>
        {limit < matches.length && (
          <button onClick={() => more(limit + 96)}>Show more</button>
        )}
        {!matches.length && (
          <p>{items.length ? 'No matching emoji.' : 'Loading…'}</p>
        )}
      </div>
    </Modal>
  )
}
