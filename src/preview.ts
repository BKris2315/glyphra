import MarkdownIt from 'markdown-it'

const parser = new MarkdownIt({ html: false })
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
parser.renderer.rules.image = (tokens, i) =>
  parser.utils.escapeHtml(tokens[i].content)
export const render = (text: string) => parser.render(text)

export function outline(text: string) {
  const headings: { line: number; level: number; title: string }[] = []
  const tokens = parser.parse(text, {})
  tokens.forEach((token, i) => {
    if (token.type === 'heading_open' && token.map) {
      headings.push({
        line: token.map[0] + 1,
        level: Number(token.tag[1]),
        title: tokens[i + 1].content,
      })
    }
  })
  return headings
}
