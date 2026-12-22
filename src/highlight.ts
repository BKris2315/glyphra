import hljs from 'highlight.js/lib/core'
import javascript from 'highlight.js/lib/languages/javascript'
import typescript from 'highlight.js/lib/languages/typescript'
import python from 'highlight.js/lib/languages/python'
import rust from 'highlight.js/lib/languages/rust'
import css from 'highlight.js/lib/languages/css'
import xml from 'highlight.js/lib/languages/xml'
import bash from 'highlight.js/lib/languages/bash'
import json from 'highlight.js/lib/languages/json'
import sql from 'highlight.js/lib/languages/sql'
import yaml from 'highlight.js/lib/languages/yaml'

for (const [name, grammar] of Object.entries({
  javascript,
  typescript,
  python,
  rust,
  css,
  xml,
  bash,
  json,
  sql,
  yaml,
})) {
  hljs.registerLanguage(name, grammar)
}

export function highlight(code: string, language: string) {
  if (!language || !hljs.getLanguage(language) || code.length > 50000) return ''
  return hljs.highlight(code, { language, ignoreIllegals: true }).value
}

// Translate highlighted spans back to source offsets. CodeMirror still owns the text.
export function ranges(code: string, language: string) {
  const html = highlight(code, language)
  const result: { from: number; to: number; style: string }[] = []
  if (!html) return result
  const template = document.createElement('template')
  template.innerHTML = html
  if (template.content.textContent !== code) return result
  let offset = 0
  function visit(parent: Node) {
    parent.childNodes.forEach((child) => {
      const from = offset
      if (child.nodeType === Node.TEXT_NODE)
        offset += child.textContent?.length ?? 0
      else if (child instanceof Element) {
        visit(child)
        if (offset > from)
          result.push({ from, to: offset, style: child.className })
      }
    })
  }
  visit(template.content)
  return result
}
