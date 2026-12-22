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

// Insert one line into an existing mapping, or create a header on a plain note.
// Reject ambiguous fences and complex mappings instead of rewriting their YAML.
export function addProperty(text: string, key: string, value: string) {
  if (!/^[a-zA-Z][\w-]{0,63}$/.test(key))
    throw Error(
      'Use a letter first, then letters, numbers, underscores or dashes.',
    )
  const header = frontMatter(text)
  const field = key + ': ' + JSON.stringify(value) + '\n'
  if (!header) {
    if (/^---[ \t]*(?:\n|$)/.test(text))
      throw Error('Edit the existing header in Source mode.')
    return { from: 0, insert: '---\n' + field + '---\n\n' }
  }
  const from = text.indexOf('\n') + 1
  const check = frontMatter(text.slice(0, from) + field + text.slice(from))
  if (!check || check.fields[key] !== value)
    throw Error('Choose a new key or edit this header in Source mode.')
  return { from, insert: field }
}
