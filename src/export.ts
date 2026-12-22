import { strToU8, zipSync } from 'fflate'
import { encode, type Format } from './document.ts'
import { exportTokens, render } from './preview.ts'

export const formats = {
  md: 'Markdown',
  markdown: 'Markdown (long extension)',
  html: 'HTML page',
  tex: 'LaTeX source',
  pdf: 'PDF document',
  docx: 'Word document',
  doc: 'Word 97–2003',
  txt: 'Plain text',
}
export type Extension = keyof typeof formats
export const needsOffice = (ext: Extension) => ext === 'doc' || ext === 'pdf'
export function filename(name: string, ext: Extension) {
  return (
    (name.replace(/\.(?:md|markdown)$/i, '').replace(/[\\/]/g, '-') ||
      'Document') +
    '.' +
    ext
  )
}

type Span = {
  text: string
  bold?: boolean
  italic?: boolean
  strike?: boolean
  code?: boolean
}
type Block = {
  table?: Span[][][]
  runs: Span[]
  level?: number
  quote?: boolean
  indent?: number
}
function blocks(text: string) {
  const result: Block[] = []
  const lists: (number | null)[] = []
  let level = 0,
    quote = 0,
    prefix = '',
    row: Span[][] | undefined,
    table: Span[][][] | undefined
  for (const t of exportTokens(text)) {
    switch (t.type) {
      case 'heading_open':
        level = Number(t.tag[1])
        break
      case 'heading_close':
        level = 0
        break
      case 'blockquote_open':
        quote++
        break
      case 'blockquote_close':
        quote--
        break
      case 'bullet_list_open':
        lists.push(null)
        break
      case 'ordered_list_open':
        lists.push(Number(t.attrGet('start') ?? 1))
        break
      case 'bullet_list_close':
      case 'ordered_list_close':
        lists.pop()
        break
      case 'list_item_open': {
        const index = lists.length - 1
        const n = lists[index]
        prefix = n === null ? '• ' : n + '. '
        if (n !== null) lists[index] = n + 1
        break
      }
      case 'table_open':
        table = []
        break
      case 'table_close':
        if (table?.length) result.push({ table, runs: [] })
        table = undefined
        break
      case 'tr_open':
        row = []
        break
      case 'tr_close':
        if (row) table?.push(row)
        row = undefined
        break
      case 'hr':
        result.push({ runs: [{ text: '————' }] })
        break
      case 'fence':
      case 'code_block':
        result.push({
          runs: [{ text: t.content.replace(/\n$/, ''), code: true }],
        })
        break
      case 'footnote_open':
        prefix = '[' + (t.meta.id + 1) + '] '
        break
      case 'inline': {
        const runs: Span[] = []
        if (prefix) runs.push({ text: prefix })
        prefix = ''
        let bold = 0,
          italic = 0,
          strike = 0
        for (const child of t.children ?? []) {
          switch (child.type) {
            case 'strong_open':
              bold++
              continue
            case 'strong_close':
              bold--
              continue
            case 'em_open':
              italic++
              continue
            case 'em_close':
              italic--
              continue
            case 's_open':
              strike++
              continue
            case 's_close':
              strike--
              continue
            case 'link_open':
            case 'link_close':
            case 'footnote_anchor':
              continue
          }
          let value = child.content
          if (child.type === 'softbreak') value = ' '
          if (child.type === 'hardbreak') value = '\n'
          if (child.type === 'footnote_ref')
            value = '[' + (child.meta.id + 1) + ']'
          if (child.type === 'task')
            value = child.content === ' ' ? '[ ] ' : '[x] '
          if (child.type === 'math') value = child.markup + value + child.markup
          runs.push({
            text: value,
            bold: !!bold,
            italic: !!italic,
            strike: !!strike,
            code: child.type === 'code_inline',
          })
        }
        if (row) row.push(runs)
        else result.push({ runs, level, quote: !!quote, indent: lists.length })
      }
    }
  }
  return result
}

const xml = (s: string) =>
  s
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
function paragraph({ runs, level, quote, indent }: Block): string {
  const properties =
    '<w:spacing w:after="160" w:line="300"/><w:ind w:left="' +
    (quote ? 420 : (indent ?? 0) * 300) +
    '"/>' +
    (level ? '<w:outlineLvl w:val="' + (level - 1) + '"/>' : '')
  const content = runs
    .map((run) => {
      const style =
        (run.code
          ? '<w:rFonts w:ascii="Courier New" w:hAnsi="Courier New"/>'
          : '') +
        (level || run.bold ? '<w:b/>' : '') +
        (quote || run.italic ? '<w:i/>' : '') +
        (run.strike ? '<w:strike/>' : '') +
        '<w:sz w:val="' +
        (level ? Math.max(24, 44 - level * 5) : run.code ? 19 : 22) +
        '"/>'
      const value = xml(run.text)
        .replaceAll('\n', '</w:t><w:br/><w:t xml:space="preserve">')
        .replaceAll('\t', '</w:t><w:tab/><w:t xml:space="preserve">')
      return (
        '<w:r><w:rPr>' +
        style +
        '</w:rPr><w:t xml:space="preserve">' +
        value +
        '</w:t></w:r>'
      )
    })
    .join('')
  return '<w:p><w:pPr>' + properties + '</w:pPr>' + content + '</w:p>'
}
function wordTable(rows: Span[][][]) {
  const width = Math.floor(9106 / rows[0].length)
  const grid = rows[0].map(() => '<w:gridCol w:w="' + width + '"/>').join('')
  const borders = ['top', 'bottom', 'left', 'right', 'insideH', 'insideV']
    .map((edge) => '<w:' + edge + ' w:val="single" w:sz="4" w:color="CBD5D1"/>')
    .join('')
  const contents = rows
    .map(
      (row, index) =>
        '<w:tr>' +
        row
          .map((cell) => {
            const style = index === 0 ? '<w:shd w:fill="E5F0EA"/>' : ''
            const runs =
              index === 0 ? cell.map((r) => ({ ...r, bold: true })) : cell
            return (
              '<w:tc><w:tcPr><w:tcW w:w="' +
              width +
              '" w:type="dxa"/>' +
              style +
              '</w:tcPr>' +
              paragraph({ runs }) +
              '</w:tc>'
            )
          })
          .join('') +
        '</w:tr>',
    )
    .join('')
  return (
    '<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/><w:tblBorders>' +
    borders +
    '</w:tblBorders></w:tblPr><w:tblGrid>' +
    grid +
    '</w:tblGrid>' +
    contents +
    '</w:tbl><w:p/>'
  )
}
function wordDocument(items: Block[]) {
  const body = items
    .map((b) => (b.table ? wordTable(b.table) : paragraph(b)))
    .join('')
  const doc =
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' +
    body +
    '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1250" w:bottom="1250" w:left="1400" w:right="1400"/></w:sectPr></w:body></w:document>'
  return zipSync({
    '[Content_Types].xml': strToU8(
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
    ),
    '_rels/.rels': strToU8(
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
    ),
    'word/document.xml': strToU8(doc),
  })
}

const specials: Record<string, string> = {
  '\\': '\\textbackslash{}',
  '~': '\\textasciitilde{}',
  '^': '\\textasciicircum{}',
  '•': '\\textbullet{}',
  '\n': '\\newline{}\n',
}
function texRuns(runs: Span[]) {
  return runs
    .map((run) => {
      // Even fenced code and math are literal data. No document-supplied TeX commands.
      let text = run.text.replace(
        /[\\{}$%#&_~^•\n]/g,
        (c) => specials[c] ?? '\\' + c,
      )
      if (run.code) text = '\\texttt{' + text + '}'
      if (run.italic) text = '\\emph{' + text + '}'
      if (run.bold) text = '\\textbf{' + text + '}'
      if (run.strike) text = '\\sout{' + text + '}'
      return text
    })
    .join('')
}
function latex(items: Block[]) {
  const body = items
    .map((block) => {
      if (block.table) {
        const rows = block.table
          .map((row) => row.map(texRuns).join(' & ') + ' \\\\\\hline')
          .join('\n')
        return (
          '\\begin{tabularx}{\\linewidth}{|' +
          'X|'.repeat(block.table[0].length) +
          '}\\hline\n' +
          rows +
          '\n\\end{tabularx}'
        )
      }
      let line = texRuns(block.runs)
      if (block.level)
        line =
          '\\' +
          [
            'section',
            'subsection',
            'subsubsection',
            'paragraph',
            'subparagraph',
          ][Math.min(4, block.level - 1)] +
          '*{' +
          line +
          '}'
      return block.quote ? '\\begin{quote}' + line + '\\end{quote}' : line
    })
    .join('\n\n')
  return (
    '% Compile with LuaLaTeX or XeLaTeX\n\\documentclass{article}\n\\usepackage{fontspec,tabularx}\n\\usepackage[normalem]{ulem}\n\\begin{document}\n' +
    body +
    '\n\\end{document}\n'
  )
}
export function htmlPage(text: string, title: string) {
  const content = render(text)
    .replace(
      /<button type="button" class="link" data-note="[^"]*">/g,
      '<span class="link">',
    )
    .replaceAll('</button>', '</span>')
  return (
    '<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' +
    xml(title) +
    '</title><style>body{margin:3rem auto;padding:0 6%;max-width:45rem;font:18px/1.65 Georgia,serif;color:#262c28;overflow-wrap:anywhere}pre,code{background:#f3f5ef;white-space:pre-wrap}pre,blockquote{padding:1em}blockquote{border-left:3px solid #28735e}table{border-collapse:collapse}td,th{border:1px solid #ccc;padding:.4em}.link,a{color:#28735e}.task-row{list-style:none}dt{font-weight:bold}</style></head><body>' +
    content +
    '</body></html>'
  )
}

// DOC and PDF conversion starts from a freshly generated, macro-free Word file.
export function exportBytes(
  text: string,
  name: string,
  format: Format,
  ext: Extension,
) {
  if (ext === 'md' || ext === 'markdown') return encode(text, format)
  if (ext === 'html') return strToU8(htmlPage(text, name))
  const items = blocks(text)
  if (ext === 'txt')
    return strToU8(
      items
        .map((b) =>
          b.table
            ? b.table
                .map((row) =>
                  row
                    .map((cell) => cell.map((r) => r.text).join(''))
                    .join('\t'),
                )
                .join('\n')
            : b.runs.map((r) => r.text).join(''),
        )
        .join('\n\n'),
    )
  if (ext === 'tex') return strToU8(latex(items))
  return wordDocument(items)
}
