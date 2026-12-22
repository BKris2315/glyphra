import { invoke } from '@tauri-apps/api/core'
import { native } from './native'
import { decode } from './document'

export type Entry = {
  path: string
  read: () => Promise<{
    bytes: ArrayBuffer
    nativeId?: number
    canOverwrite?: boolean
  }>
}
export type Folder = { name: string; entries: Map<string, Entry> }
export type Location = { folder: Folder; entry: Entry }
export const isNote = (path: string) => /\.(md|markdown)$/i.test(path)

export async function chooseFolder(): Promise<Folder | undefined> {
  const entries = new Map<string, Entry>()
  if (native) {
    const folder = await invoke<{
      name: string
      paths: string[]
      id: number
    } | null>('pick_folder')
    if (!folder) return
    folder.paths.forEach((path, index) =>
      entries.set(path, {
        path,
        read: async () => {
          const result = await invoke<{
            id: number
            bytes: number[]
            canOverwrite: boolean
          }>('read_entry', { folder: folder.id, index })
          return {
            nativeId: result.id,
            canOverwrite: result.canOverwrite,
            bytes: new Uint8Array(result.bytes).buffer,
          }
        },
      }),
    )
    return { name: folder.name, entries }
  }
  const input = document.createElement('input')
  input.type = 'file'
  input.webkitdirectory = true
  const files = await new Promise<File[]>((resolve) => {
    input.onchange = () => resolve(Array.from(input.files ?? []))
    input.oncancel = () => resolve([])
    input.click()
  })
  if (!files.length) return
  for (const file of files) {
    const path = file.webkitRelativePath.split('/').slice(1).join('/')
    if (path.split('/').some((s) => s.startsWith('.') || s === 'node_modules'))
      continue
    if (
      isNote(path) ||
      (/\.(png|jpe?g|webp|gif)$/i.test(path) && file.size <= 8 * 1024 * 1024)
    )
      entries.set(path, {
        path,
        read: async () => ({ bytes: await file.arrayBuffer() }),
      })
  }
  return { name: files[0].webkitRelativePath.split('/')[0], entries }
}

export async function readNote(entry: Entry) {
  const data = await entry.read()
  return { ...data, ...decode(data.bytes), name: entry.path.split('/').pop()! }
}

export function resolve(location: Location, ref: string) {
  let path: string
  try {
    path = decodeURIComponent(ref.split(/[?#]/)[0])
  } catch {
    return
  }
  if (!path || path.startsWith('/') || /[:\\]/.test(path)) return
  const parts = location.entry.path.split('/').slice(0, -1)
  for (const segment of path.split('/')) {
    if (segment === '..') {
      if (!parts.pop()) return
    } else if (segment !== '.' && segment) parts.push(segment)
  }
  return location.folder.entries.get(parts.join('/'))
}
