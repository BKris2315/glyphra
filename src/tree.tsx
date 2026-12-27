import { FilePlus2, FileText, FolderPlus } from 'lucide-react'
import { type Folder, type Entry, isNote } from './workspace'
import { Tool } from './controls'
import { useMemo, useRef, useState } from 'react'

type Branch = { children: Map<string, Branch>; notes: Entry[] }
const branch = (): Branch => ({ children: new Map(), notes: [] })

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
      for (const dir of [...folder.dirs].sort())
        if (dir) descend(dir.split('/'))
    const entries = [...folder.entries.values()].sort((a, b) =>
      a.path < b.path ? -1 : 1,
    )
    for (const entry of entries) {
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
  function items(tree: Branch, path = ''): React.ReactNode {
    return (
      <>
        {draft?.parent === path && (
          <NameInput
            directory={draft.directory}
            submit={(name) => create(path, name, draft.directory)}
            close={() => setDraft(undefined)}
          />
        )}
        {Array.from(tree.children, ([name, child]) => {
          const inner = path ? path + '/' + name : name
          return (
            <details key={name} open={query ? true : undefined}>
              <summary>
                {name}
                {folder.create && (
                  <span
                    className="tree-tools"
                    onClick={(e) => {
                      e.preventDefault()
                      e.currentTarget.closest('details')!.open = true
                    }}
                  >
                    {tools(inner)}
                  </span>
                )}
              </summary>
              {items(child, inner)}
            </details>
          )
        })}
        {tree.notes.map((entry) => (
          <button
            key={entry.path}
            className="file"
            title={entry.path}
            aria-pressed={entry === active}
            onClick={() => open(entry)}
          >
            <FileText />
            <span>{entry.path.split('/').pop()}</span>
          </button>
        ))}
      </>
    )
  }
  return (
    <>
      {folder.create && <div className="row">{tools('')}</div>}
      {items(root)}
      {!root.children.size && !root.notes.length && (
        <p>No matching Markdown files.</p>
      )}
    </>
  )
}
