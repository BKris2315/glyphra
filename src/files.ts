import { native, openNative, saveNative } from './native'
import { decode, encode, type Format } from './document.ts'

export type Handle = {
  getFile(): Promise<File>
  createWritable(): Promise<FileSystemWritableFileStream>
}
const pickers = window as Window & {
  showOpenFilePicker?: (options: object) => Promise<Handle[]>
  showSaveFilePicker?: (options: object) => Promise<Handle>
}
const types = [
  {
    description: 'Markdown',
    accept: { 'text/markdown': ['.md', '.markdown'] },
  },
]

export async function read(file: File, handle?: Handle) {
  const bytes = await file.arrayBuffer()
  return {
    canOverwrite: !!handle,
    nativeId: undefined as number | undefined,
    name: file.name,
    ...decode(bytes),
    handle,
    bytes,
  }
}

export async function open() {
  if (native) return openNative()
  if (pickers.showOpenFilePicker) {
    const [handle] = await pickers.showOpenFilePicker({ types })
    return read(await handle.getFile(), handle)
  }
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = '.md,.markdown,text/markdown'
  const file = await new Promise<File>((resolve, reject) => {
    input.onchange = () => resolve(input.files![0])
    input.oncancel = () => reject(new DOMException('Canceled', 'AbortError'))
    input.click()
  })
  return read(file)
}

export async function save(
  source: {
    name: string
    format: Format
    nativeId?: number
    handle?: Handle
    bytes?: ArrayBuffer
  },
  text: string,
  as: boolean,
) {
  const data = encode(text, source.format)
  if (native) return saveNative(source, data, as)
  let handle = as ? undefined : source.handle
  if (!handle && pickers.showSaveFilePicker) {
    handle = await pickers.showSaveFilePicker({
      types,
      suggestedName: source.name,
    })
  }
  if (!handle) {
    const link = document.createElement('a')
    link.download = source.name
    link.href = URL.createObjectURL(new Blob([data], { type: 'text/markdown' }))
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 30000)
    return
  }
  const current = await handle.getFile()
  if (!as && source.handle && source.bytes) {
    const actual = new Uint8Array(await current.arrayBuffer())
    const original = new Uint8Array(source.bytes)
    if (
      actual.length !== original.length ||
      actual.some((b, i) => b !== original[i])
    ) {
      throw Error('File changed on disk. Use Save As to keep a separate copy.')
    }
  }
  const stream = await handle.createWritable()
  try {
    await stream.write(data)
    await stream.close()
  } catch (error) {
    await stream.abort().catch(() => {})
    throw error
  }
  return { handle, name: current.name, bytes: data.buffer }
}
