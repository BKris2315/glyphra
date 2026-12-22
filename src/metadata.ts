import { parseDocument, isMap, isScalar, isSeq } from 'yaml'

// Only display plain values. Never serialize a parsed YAML tree over a user's file.
export function frontMatter(text: string) {
  const block = /^---[ \t]*\n([\s\S]*?)^(?:---|\.\.\.)[ \t]*(?:\n|$)/m.exec(
    text.slice(0, 32768),
  )
  if (!block || block.index !== 0) return
  try {
    const doc = parseDocument(block[1], { schema: 'failsafe', strict: true })
    if (doc.errors.length || doc.warnings.length || !isMap(doc.contents)) return
    const fields: Record<string, string> = Object.create(null)
    for (const { key, value } of doc.contents.items) {
      if (!isScalar(key)) continue
      if (isScalar(value)) fields[String(key.value)] = String(value.value)
      else if (isSeq(value) && value.items.every(isScalar))
        fields[String(key.value)] = value.items
          .map((x) => (isScalar(x) ? String(x.value) : ''))
          .join(', ')
    }
    return {
      fields,
      length: block[0].length,
      lines: block[0].split('\n').length - 1,
    }
  } catch {
    return
  }
}
