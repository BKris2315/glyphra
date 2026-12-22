export type Format = { bom: boolean; newline: '\n' | '\r\n' }
export const plain: Format = { bom: false, newline: '\n' }

export function decode(bytes: ArrayBuffer) {
  const raw = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(
    bytes,
  )
  const bom = raw.startsWith('\ufeff')
  const body = raw.slice(bom ? 1 : 0)
  if (
    body.includes('\0') ||
    /\r(?!\n)/.test(body) ||
    (body.includes('\r') && /(?<!\r)\n/.test(body))
  ) {
    throw Error(
      'Binary content or inconsistent line endings. File left untouched.',
    )
  }
  const format: Format = { bom, newline: body.includes('\r') ? '\r\n' : '\n' }
  return { text: body.replaceAll('\r\n', '\n'), format }
}

export function encode(text: string, format: Format) {
  if (/[\uD800-\uDFFF]/u.test(text))
    throw Error('Incomplete Unicode character. Save canceled.')
  return new TextEncoder().encode(
    (format.bom ? '\ufeff' : '') + text.replaceAll('\n', format.newline),
  )
}
