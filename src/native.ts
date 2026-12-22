import { invoke, isTauri } from '@tauri-apps/api/core'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { decode } from './document'

export const native = isTauri()

interface DocumentResult {
  canOverwrite: boolean
  id: number
  name: string
  bytes: number[]
}

async function pick(command: string, args?: Record<string, unknown>) {
  const result = await invoke<DocumentResult | null>(command, args)
  if (!result) throw new DOMException('Canceled', 'AbortError')
  return result
}

export async function openNative() {
  const { id, name, bytes: raw, canOverwrite } = await pick('open_markdown')
  const bytes = new Uint8Array(raw).buffer
  return { canOverwrite, nativeId: id, name, bytes, ...decode(bytes) }
}

export async function saveNative(
  source: { nativeId?: number; name: string; bytes?: ArrayBuffer },
  data: Uint8Array<ArrayBuffer>,
  as: boolean,
) {
  const { id, name, canOverwrite } = await pick('save_markdown', {
    id: as ? null : (source.nativeId ?? null),
    name: source.name,
    expected:
      !as && source.bytes ? Array.from(new Uint8Array(source.bytes)) : null,
    data: Array.from(data),
  })
  return { canOverwrite, nativeId: id, name, bytes: data.buffer }
}

export function confirmDiscard(name: string) {
  return native
    ? invoke<boolean>('discard_changes')
    : Promise.resolve(confirm('Discard unsaved changes to ' + name + '?'))
}

export function guardClose(dirty: () => boolean) {
  if (!native) return
  const stop = getCurrentWindow().onCloseRequested(async (event) => {
    if (!dirty()) return
    event.preventDefault()
    if (await invoke<boolean>('discard_changes'))
      await getCurrentWindow().destroy()
  })
  return () => {
    void stop.then((unlisten) => unlisten())
  }
}

export function officeAvailable() {
  return native ? invoke<boolean>('office_available') : Promise.resolve(false)
}

export async function exportCopy(
  name: string,
  extension: string,
  bytes: Uint8Array,
) {
  if (native) {
    const file = await invoke<string | null>('export_copy', {
      name,
      extension,
      data: Array.from(bytes),
    })
    return file ? 'Exported ' + file : ''
  }
  const url = URL.createObjectURL(
    new Blob([new Uint8Array(bytes)], { type: 'application/octet-stream' }),
  )
  const download = document.createElement('a')
  download.href = url
  download.download = name
  download.click()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
  return 'Download requested for ' + name
}
