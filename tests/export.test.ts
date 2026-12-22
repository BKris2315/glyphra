import test from 'node:test'
import assert from 'node:assert/strict'
import { unzipSync, strFromU8 } from 'fflate'
import { exportBytes, filename, htmlPage } from '../src/export.ts'
import { plain } from '../src/document.ts'

test('Markdown exports use the current text and byte format', () => {
  for (const ext of ['md', 'markdown'] as const) {
    assert.equal(filename('draft.MD', ext), 'draft.' + ext)
    assert.deepEqual(
      exportBytes(
        '**draft**  \n🚀\n',
        'draft.md',
        { bom: true, newline: '\r\n' },
        ext,
      ),
      new TextEncoder().encode('\ufeff**draft**  \r\n🚀\r\n'),
    )
  }
})
test('HTML is inert, including names and links', () => {
  const html = htmlPage(
    '# Notes\n\n<script>alert(1)</script> [link](folder/a.md) ![test](https://example.org/a.jpg)',
    '</title><script>1</script>',
  )
  assert.doesNotMatch(html, /<script|<button|<img|https:\/\//)
  assert.match(html, /<h1>Notes<\/h1>/)
})
test('DOCX has a Word package, styles, Unicode and literal markup', () => {
  const files = unzipSync(
    exportBytes('# Report\n\n**🚀** & <fake>', 'a.md', plain, 'docx'),
  )
  const xml = strFromU8(files['word/document.xml'])
  assert.ok(files['[Content_Types].xml'])
  assert.match(xml, /<w:b\/>/)
  assert.match(xml, /🚀/)
  assert.match(xml, /&amp; &lt;fake&gt;/)
})
test('TeX escapes document commands and preserves formatted content', () => {
  const tex = strFromU8(
    exportBytes(
      '# A&B\n\n**Text**\n\n```\n\\input{test} %\n```',
      'a.md',
      plain,
      'tex',
    ),
  )
  assert.ok(tex.includes('\\section*{A\\&B}'))
  assert.ok(tex.includes('\\textbf{Text}'))
  assert.ok(!tex.includes('\\input{test}'))
})
test('tables become structured Word and TeX tables', () => {
  const markdown = '| Item | Price |\n| --- | --- |\n| Tea | $9 |'
  const doc = unzipSync(exportBytes(markdown, 'test.md', plain, 'docx'))
  const xml = strFromU8(doc['word/document.xml'])
  assert.equal(xml.match(/<w:tc>/g)?.length, 4)
  assert.match(xml, /<w:tbl>/)
  const tex = strFromU8(exportBytes(markdown, 'test.md', plain, 'tex'))
  assert.ok(tex.includes('\n\\begin{tabularx}{\\linewidth}'))
  assert.ok(tex.includes('Tea & \\$9'))
})
