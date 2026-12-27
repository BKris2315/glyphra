import { ChevronRight, FilePlus2, FileText, FolderPlus } from 'lucide-react'
import { type Folder, type Entry, isNote } from './workspace'
import { Group, Tool } from './controls'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'

type Branch = { children: Map<string, Branch>; notes: Entry[] }
const branch = (): Branch => ({ children: new Map(), notes: [] })
const order = new Intl.Collator(undefined, { numeric: true })

function NameInput({
  directory,
  submit,
  close,
}: {
  directory: boolean
  submit: (name: string) => Promise<boolean>
  close: () => void
}) {
  const busy = useRef(false)
  return (
    <form
      className="new-entry"
      onSubmit={async (e) => {
        e.preventDefault()
        if (busy.current) return
        const name = String(new FormData(e.currentTarget).get('name')).trim()
        busy.current = true
        const done = !name || (await submit(name))
        busy.current = false
        if (done) close()
      }}
    >
      <input
        autoFocus
        name="name"
        autoComplete="off"
        spellCheck={false}
        aria-label={directory ? 'Folder name' : 'File name'}
        placeholder={directory ? 'Folder name' : 'File name.md'}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && !e.nativeEvent.isComposing && !busy.current)
            close()
        }}
        // Keep the name when the whole window loses focus.
        onBlur={() => {
          if (!busy.current && document.hasFocus()) close()
        }}
      />
    </form>
  )
}

export function Tree({
  folder,
  query,
  open,
  create,
  active,
}: {
  folder: Folder
  query: string
  open: (entry: Entry) => void
  create: (parent: string, name: string, directory: boolean) => Promise<boolean>
  active?: Entry
}) {
  const [draft, setDraft] = useState<{ parent: string; directory: boolean }>()
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set())
  // Creating an item keeps the same index, so only another folder starts over.
  useLayoutEffect(() => {
    setOpened(new Set())
    setDraft(undefined)
  }, [folder.entries])
  function expand(path: string, on: boolean) {
    setOpened((old) => {
      const next = new Set(old)
      if (on) next.add(path)
      else next.delete(path)
      return next
    })
  }
  const root = useMemo(() => {
    const root = branch()
    function descend(names: string[]) {
      let current = root
      for (const name of names) {
        if (!current.children.has(name)) current.children.set(name, branch())
        current = current.children.get(name)!
      }
      return current
    }
    if (!query)
      for (const dir of folder.dirs) if (dir) descend(dir.split('/'))
    for (const entry of folder.entries.values()) {
      if (
        !isNote(entry.path) ||
        !entry.path.toLowerCase().includes(query.toLowerCase())
      )
        continue
      descend(entry.path.split('/').slice(0, -1)).notes.push(entry)
    }
    return root
  }, [folder, query])
  function tools(parent: string) {
    const suffix = parent && ' in ' + parent
    return (
      <>
        <Tool
          label={'New file' + suffix}
          action={() => setDraft({ parent, directory: false })}
        >
          <FilePlus2 />
        </Tool>
        <Tool
          label={'New folder' + suffix}
          action={() => setDraft({ parent, directory: true })}
        >
          <FolderPlus />
        </Tool>
      </>
    )
  }
  function items(tree: Branch, path = '', depth = 0): React.ReactNode {
    const indent = { '--depth': depth } as React.CSSProperties
    return (
      <>
        {draft?.parent === path && (
          <div className="tree-row" style={indent}>
            <NameInput
              directory={draft.directory}
              submit={(name) => create(path, name, draft.directory)}
              close={() => setDraft(undefined)}
            />
          </div>
        )}
        {Array.from(tree.children)
          .sort(([a], [b]) => order.compare(a, b))
          .map(([name, child]) => {
            const inner = path ? path + '/' + name : name
            const expanded = !!query || opened.has(inner)
            return (
              <details key={name} open={expanded} style={indent}>
                <summary
                  className="tree-row"
                  title={inner}
                  onClick={(e) => {
                    e.preventDefault()
                    if (!query) expand(inner, !expanded)
                  }}
                >
                  <ChevronRight />
                  <span>{name}</span>
                  {folder.create && (
                    <div
                      className="tree-tools"
                      onClick={(e) => {
                        e.preventDefault()
                        e.stopPropagation()
                        expand(inner, true)
                      }}
                    >
                      {tools(inner)}
                    </div>
                  )}
                </summary>
                {expanded && items(child, inner, depth + 1)}
              </details>
            )
          })}
        {tree.notes
          .map((entry) => ({ entry, name: entry.path.split('/').pop()! }))
          .sort((a, b) => order.compare(a.name, b.name))
          .map(({ entry, name }) => (
            <button
              key={entry.path}
              className="file tree-row"
              style={indent}
              title={entry.path}
              aria-pressed={entry === active}
              onClick={() => open(entry)}
            >
              <FileText />
              <span>{name}</span>
            </button>
          ))}
      </>
    )
  }
  return (
    <Group
      className="explorer"
      title={folder.name}
      actions={folder.create && tools('')}
    >
      {items(root)}
      {!root.children.size && !root.notes.length && (
        <p>No matching Markdown files.</p>
      )}
    </Group>
  )
}
