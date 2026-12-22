import test from 'node:test'
import assert from 'node:assert/strict'
import { decode, encode } from '../src/document.ts'
import { createState, changeMode } from '../src/editor.ts'
import { render, outline } from '../src/preview.ts'
import { undo } from '@codemirror/commands'

for (const raw of [
  '',
  '\ufeff---\r\nkey: 🙂\r\n---\r\n  \r\n',
  '##  A **b**  \n\n:::unknown\n$α$\n:::',
  '\n\n',
  'a\t  ',
]) {
  test(
    'preserve bytes through edit, mode change and undo ' + JSON.stringify(raw),
    () => {
      const bytes = new TextEncoder().encode(raw)
      const { text, format } = decode(bytes.buffer)
      let state = createState(text)
      state = state.update({ changes: { from: 0, insert: 'X' } }).state
      state = state.update({ effects: changeMode(false) }).state
      assert.ok(
        undo({
          state,
          dispatch: (tr) => {
            state = tr.state
          },
        }),
      )
      assert.deepEqual(encode(state.doc.toString(), format), bytes)
    },
  )
}
test('reject ambiguous bytes and malformed text', () => {
  for (const bytes of [[255], [0], [13], [13, 10, 10]])
    assert.throws(() => decode(new Uint8Array(bytes).buffer))
  assert.throws(() => encode('\ud800', { bom: false, newline: '\n' }))
})
test('preview has no executable tags or external fetches', () => {
  const html = render(
    '<script>alert(1)</script>\n\n![<img>](https://example.org/a) [x](javascript:alert(1)) [web](https://example.org)',
  )
  assert.doesNotMatch(html, /<script|<img|href=|src=/)
  assert.match(render('**strong**'), /<strong>/)
})
test('outline skips fenced headings', () => {
  assert.deepEqual(outline('~~~\n# hidden\n~~~\n## Visible'), [
    { level: 2, line: 4, title: 'Visible' },
  ])
})
test('advanced syntax keeps line offsets and escapes untrusted metadata, code and diagrams', () => {
  const source =
    '---\ntags: [paper, notes]\ntitle: "<script>"\n---\n# Main\n\n- [x] done\n\n> [!TIP]\n> Example\n\nA footnote[^1].\n\n[^1]: Hello\n\n```js\nconst x = "<img onerror=alert()>";\n```\n\n```mermaid\n</pre><script>1</script>\n```'
  assert.deepEqual(outline(source), [{ level: 1, line: 5, title: 'Main' }])
  const html = render(source)
  assert.doesNotMatch(html, /<script|<img/)
  for (const part of [
    'paper, notes',
    'hljs-keyword',
    'callout tip',
    'footnote-ref',
    'disabled checked',
    'class="diagram"',
  ])
    assert.ok(html.includes(part), part)
})

import { addProperty } from '../src/metadata.ts'
test('property insertion preserves original syntax and refuses ambiguous headers', () => {
  const source = '---\ntitle: "X"   # keep comment\n---\n\nBody '
  const { from, insert } = addProperty(source, 'category', 'a: b')
  assert.equal(
    source.slice(0, from) + insert + source.slice(from),
    '---\ncategory: "a: b"\ntitle: "X"   # keep comment\n---\n\nBody ',
  )
  assert.throws(() => addProperty(source, 'title', 'duplicate'))
  assert.throws(() => addProperty('---\n[bad', 'key', 'value'))
})
