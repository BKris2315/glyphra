import { FileText } from 'lucide-react'
import { type Folder, type Entry, isNote } from './workspace'
import { useMemo } from 'react'

type Branch = { children: Map<string, Branch>; notes: Entry[] }
const branch = (): Branch => ({ children: new Map(), notes: [] })
export function Tree({
  folder,
  query,
  open,
  active,
}: {
  folder: Folder
  query: string
  open: (entry: Entry) => void
  active?: Entry
}) {
  const root = useMemo(() => {
    const root = branch()
    for (const entry of folder.entries.values()) {
      if (
        !isNote(entry.path) ||
        !entry.path.toLowerCase().includes(query.toLowerCase())
      )
        continue
      let current = root
      for (const name of entry.path.split('/').slice(0, -1)) {
        if (!current.children.has(name)) current.children.set(name, branch())
        current = current.children.get(name)!
      }
      current.notes.push(entry)
    }
    return root
  }, [folder, query])
  function items(tree: Branch): React.ReactNode {
    return (
      <>
        {Array.from(tree.children, ([name, child]) => (
          <details key={name} open={query ? true : undefined}>
            <summary>{name}</summary>
            {items(child)}
          </details>
        ))}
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
  return root.children.size || root.notes.length ? (
    items(root)
  ) : (
    <p>No matching Markdown files.</p>
  )
}
