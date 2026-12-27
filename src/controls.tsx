import { useState, type ReactNode } from 'react'
import {
  Bold,
  Italic,
  Strikethrough,
  Heading1,
  Heading2,
  Link2,
  List,
  ListOrdered,
  ListChecks,
  Quote,
  Image,
  Table,
  SquareCode,
  Minus,
  ChevronDown,
} from 'lucide-react'
import type { EditorView } from '@codemirror/view'

export function Tool({
  label,
  action,
  children,
  active,
}: {
  label: string
  action: () => void
  children: ReactNode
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

export function Group({
  title,
  count,
  children,
  actions,
  className = '',
  initial = true,
}: {
  title: string
  count?: number
  actions?: ReactNode
  className?: string
  children: ReactNode
  initial?: boolean
}) {
  const [expanded, toggle] = useState(initial)
  return (
    <div className={'group ' + className} data-expanded={expanded}>
      <div className="group-head">
        <button
          className="group-title"
          aria-expanded={expanded}
          onClick={() => toggle(!expanded)}
        >
          <ChevronDown />
          <span>{title}</span>
          {count !== undefined && <small>{count}</small>}
        </button>
        {actions && (
          <div className="group-actions" onClick={() => toggle(true)}>
            {actions}
          </div>
        )}
      </div>
      {expanded && <div className="group-body">{children}</div>}
    </div>
  )
}

export function wrap(
  v: EditorView,
  left: string,
  right: string,
  placeholder = 'text',
) {
  const { from, to } = v.state.selection.main
  const text = v.state.sliceDoc(from, to) || placeholder
  const unwrap =
    from >= left.length &&
    v.state.sliceDoc(from - left.length, from) === left &&
    v.state.sliceDoc(to, to + right.length) === right &&
    from !== to
  const anchor = unwrap ? from - left.length : from + left.length
  v.dispatch({
    changes: unwrap
      ? { from: from - left.length, to: to + right.length, insert: text }
      : { from, to, insert: left + text + right },
    selection: { anchor, head: anchor + text.length },
    userEvent: 'input',
  })
  v.focus()
}

function prefix(v: EditorView, marker: string) {
  const { from, to } = v.state.selection.main
  const first = v.state.doc.lineAt(from)
  const last = v.state.doc.lineAt(to > from ? to - 1 : to)
  const edits = []
  for (let i = first.number; i <= last.number; i++) {
    const line = v.state.doc.line(i)
    const old = marker.startsWith('#')
      ? (line.text.match(/^#{1,6} /)?.[0] ?? '')
      : line.text.startsWith(marker)
        ? marker
        : ''
    edits.push({
      from: line.from,
      to: line.from + old.length,
      insert:
        old === marker
          ? ''
          : marker === '1. '
            ? i - first.number + 1 + '. '
            : marker,
    })
  }
  const changes = v.state.changes(edits)
  v.dispatch({
    changes,
    selection: { anchor: changes.mapPos(from, 1), head: changes.mapPos(to, 1) },
    userEvent: 'input',
  })
  v.focus()
}

export function Toolbar({ editor }: { editor: () => EditorView }) {
  const inline =
    (a: string, b = a, t?: string) =>
    () =>
      wrap(editor(), a, b, t)
  const line = (m: string) => () => prefix(editor(), m)
  return (
    <div className="format" role="toolbar" aria-label="Formatting">
      <Tool label="Bold" action={inline('**')}>
        <Bold />
      </Tool>
      <Tool label="Italic" action={inline('*')}>
        <Italic />
      </Tool>
      <Tool label="Strikethrough" action={inline('~~')}>
        <Strikethrough />
      </Tool>
      <i />
      <Tool label="Heading 1" action={line('# ')}>
        <Heading1 />
      </Tool>
      <Tool label="Heading 2" action={line('## ')}>
        <Heading2 />
      </Tool>
      <i />
      <Tool label="List" action={line('- ')}>
        <List />
      </Tool>
      <Tool label="Numbered list" action={line('1. ')}>
        <ListOrdered />
      </Tool>
      <Tool label="Task list" action={line('- [ ] ')}>
        <ListChecks />
      </Tool>
      <Tool label="Quote" action={line('> ')}>
        <Quote />
      </Tool>
      <i />
      <Tool label="Link" action={inline('[', '](url)')}>
        <Link2 />
      </Tool>
      <Tool label="Image" action={inline('![', '](image.png)', 'description')}>
        <Image />
      </Tool>
      <Tool label="Code block" action={inline('\n\n```\n', '\n```\n', 'code')}>
        <SquareCode />
      </Tool>
      <Tool
        label="Table"
        action={inline(
          '\n\n| ',
          ' | Column |\n| --- | --- |\n| A | B |\n',
          'Column',
        )}
      >
        <Table />
      </Tool>
      <Tool label="Divider" action={inline('\n\n---\n\n', '', '')}>
        <Minus />
      </Tool>
    </div>
  )
}

export function PropertyForm({
  insert,
}: {
  insert: (key: string, value: string) => void
}) {
  const [adding, setAdding] = useState(false)
  const [error, setError] = useState('')
  if (!adding)
    return (
      <button className="add-property" onClick={() => setAdding(true)}>
        + Add property
      </button>
    )
  return (
    <form
      className="property"
      onSubmit={(event) => {
        event.preventDefault()
        const data = new FormData(event.currentTarget)
        try {
          insert(String(data.get('key')).trim(), String(data.get('value')))
          setAdding(false)
          setError('')
        } catch (e) {
          setError(String(e))
        }
      }}
    >
      <input
        autoFocus
        aria-label="Property name"
        name="key"
        placeholder="Property name"
        required
      />
      <input
        aria-label="Property value"
        name="value"
        placeholder="Value"
        required
      />
      {error && <p role="alert">{error}</p>}
      <div className="row">
        <button
          type="button"
          onClick={() => {
            setAdding(false)
            setError('')
          }}
        >
          Cancel
        </button>
        <div className="space" />
        <button>Add</button>
      </div>
    </form>
  )
}
