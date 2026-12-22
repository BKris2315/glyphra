import MarkdownIt from 'markdown-it'

import footnotes from 'markdown-it-footnote'
import { frontMatter } from './metadata.ts'
import { highlight } from './highlight.ts'

const parser = new MarkdownIt({ html: false, highlight }).use(
  footnotes as unknown as (md: MarkdownIt) => void,
)
const escape = parser.utils.escapeHtml
parser.inline.ruler.before('escape', 'math', (state, silent) => {
  const start = state.pos
  if (state.src[start] !== '$') return false
  const delimiter = state.src[start + 1] === '$' ? '$$' : '$'
  const from = start + delimiter.length
  if (delimiter === '$' && /\s/.test(state.src[from])) return false
  let end = state.src.indexOf(delimiter, from)
  while (end !== -1 && state.src[end - 1] === '\\')
    end = state.src.indexOf(delimiter, end + 1)
  if (end <= from || end + delimiter.length > state.posMax) return false
  if (
    delimiter === '$' &&
    (/\s/.test(state.src[end - 1]) || /\d/.test(state.src[end + 1]))
  )
    return false
  if (!silent) {
    const token = state.push('math', 'span', 0)
    token.content = state.src.slice(from, end)
    token.markup = delimiter
  }
  state.pos = end + delimiter.length
  return true
})
parser.renderer.rules.math = (tokens, i) => {
  const token = tokens[i]
  return (
    '<span class="math" data-display="' +
    (token.markup.length === 2) +
    '">' +
    escape(token.content) +
    '</span>'
  )
}
parser.core.ruler.after('inline', 'extras', (state) => {
  const tokens = state.tokens
  tokens.forEach((token, i) => {
    if (token.type !== 'inline' || !token.children) return
    const first = token.children[0]
    if (first?.type !== 'text') return
    if (tokens[i - 2]?.type === 'blockquote_open') {
      const label = first.content.match(
        /^\[!(TIP|WARNING|IMPORTANT|NOTE|CAUTION)\]/i,
      )?.[1]
      if (label) {
        tokens[i - 2].attrSet('class', 'callout ' + label.toLowerCase())
        first.content =
          label.toUpperCase() + first.content.slice(label.length + 3)
      }
    }
    if (
      tokens[i - 2]?.type === 'list_item_open' &&
      /^\[[ xX]\] /.test(first.content)
    ) {
      const box = new state.Token('task', 'input', 0)
      box.content = first.content[1]
      first.content = first.content.slice(4)
      token.children.unshift(box)
      tokens[i - 2].attrSet('class', 'task-row')
    }
  })
})
parser.renderer.rules.task = (tokens, i) =>
  '<input type="checkbox" disabled ' +
  (tokens[i].content === ' ' ? '' : 'checked') +
  '> '
const fence = parser.renderer.rules.fence!
parser.renderer.rules.fence = (tokens, i, options, env, self) => {
  const token = tokens[i]
  if (token.info.trim() === 'mermaid')
    return '<pre class="diagram">' + escape(token.content) + '</pre>'
  return fence(tokens, i, options, env, self)
}
parser.enable('table').enable('strikethrough')
// Only relative document links are actionable. No URL is assigned to href.
parser.renderer.rules.link_open = (tokens, i, _, env) => {
  const target = tokens[i].attrGet('href') ?? ''
  env.note = /^([^:/?#]+\/)*[^:/?#]+\.(md|markdown)(#[^?]*)?$/i.test(target)
  return env.note
    ? '<button type="button" class="link" data-note="' +
        parser.utils.escapeHtml(target) +
        '">'
    : '<span class="link">'
}
parser.renderer.rules.link_close = (_tokens, _i, _opts, env) =>
  env.note ? '</button>' : '</span>'
parser.renderer.rules.image = (tokens, i) => {
  const target = tokens[i].attrGet('src') ?? ''
  const alt = escape(tokens[i].content)
  if (
    !/^[^:?#]+\.(png|jpe?g|gif|webp)$/i.test(target) ||
    target.startsWith('/')
  )
    return alt
  return '<span data-picture="' + escape(target) + '">' + alt + '</span>'
}
export function render(text: string) {
  const meta = frontMatter(text)
  const header = meta
    ? '<dl class="metadata">' +
      Object.entries(meta.fields)
        .map(
          ([key, value]) =>
            '<dt>' + escape(key) + '</dt><dd>' + escape(value) + '</dd>',
        )
        .join('') +
      '</dl>'
    : ''
  return header + parser.render(text.slice(meta?.length ?? 0))
}

export function outline(text: string) {
  const headings: { line: number; level: number; title: string }[] = []
  const meta = frontMatter(text)
  const tokens = parser.parse(text.slice(meta?.length ?? 0), {})
  tokens.forEach((token, i) => {
    if (token.type === 'heading_open' && token.map) {
      headings.push({
        line: token.map[0] + 1 + (meta?.lines ?? 0),
        level: Number(token.tag[1]),
        title: tokens[i + 1].content,
      })
    }
  })
  return headings
}

// Exports use the same inert Markdown parser as the on-screen preview.
export function exportTokens(text: string) {
  const header = frontMatter(text)
  return parser.parse(text.slice(header?.length ?? 0), {})
}
