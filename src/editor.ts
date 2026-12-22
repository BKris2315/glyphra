import { ranges } from './highlight.ts'
import { EditorState, Compartment } from '@codemirror/state'
import {
  EditorView,
  Decoration,
  type DecorationSet,
  ViewPlugin,
  WidgetType,
} from '@codemirror/view'
import { syntaxTree } from '@codemirror/language'
import { markdown } from '@codemirror/lang-markdown'
import { GFM } from '@lezer/markdown'
import { minimalSetup } from 'codemirror'
import { search, searchKeymap } from '@codemirror/search'
import { keymap, lineNumbers } from '@codemirror/view'

const styles: Record<string, string> = {
  StrongEmphasis: 'strong',
  Emphasis: 'italic',
  Strikethrough: 'strike',
  InlineCode: 'inlineCode',
  Link: 'link',

  TaskMarker: 'task',
}

class Marker extends WidgetType {
  readonly task: boolean
  readonly checked: boolean
  constructor(task: boolean, checked = false) {
    super()
    this.task = task
    this.checked = checked
  }
  eq(other: Marker) {
    return this.task === other.task && this.checked === other.checked
  }
  toDOM(view: EditorView) {
    if (!this.task) {
      const dot = document.createElement('span')
      dot.className = 'bullet'
      dot.textContent = '•'
      return dot
    }
    const input = document.createElement('input')
    input.type = 'checkbox'
    input.checked = this.checked
    input.setAttribute('aria-label', 'Toggle task')
    input.onchange = () => {
      const at = view.posAtDOM(input)
      if (/^\[[ xX]\]$/.test(view.state.sliceDoc(at, at + 3)))
        view.dispatch({
          changes: {
            from: at + 1,
            to: at + 2,
            insert: input.checked ? 'x' : ' ',
          },
          userEvent: 'input',
        })
    }
    return input
  }
}

function decorate(view: EditorView) {
  const { state } = view
  const marks: import('@codemirror/state').Range<Decoration>[] = []
  for (const { from, to } of view.visibleRanges) {
    syntaxTree(state).iterate({
      from,
      to,
      enter(node) {
        const line = state.doc.lineAt(node.from)
        const active = state.selection.ranges.some(
          (r) => r.from <= line.to && r.to >= line.from,
        )
        const heading = /^(?:ATX|Setext)Heading(\d)$/.exec(node.name)
        const style = heading ? 'heading h' + heading[1] : styles[node.name]
        if (style && node.to > node.from)
          marks.push(
            Decoration.mark({ class: style }).range(node.from, node.to),
          )
        if (node.name === 'FencedCode' || node.name === 'Blockquote') {
          const alert = /^>\s*\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]/i.test(
            line.text,
          )
          const cls =
            node.name === 'FencedCode' ? 'fence' : alert ? 'callout' : 'quoted'
          const end = state.doc.lineAt(Math.min(to, node.to)).number
          for (
            let i = state.doc.lineAt(Math.max(from, node.from)).number;
            i <= end;
            i++
          ) {
            marks.push(
              Decoration.line({ class: cls }).range(state.doc.line(i).from),
            )
          }
        }
        if (node.name === 'CodeText' && node.to - node.from <= 50000) {
          const language = node.node.parent?.getChild('CodeInfo')
          if (language) {
            const code = state.sliceDoc(node.from, node.to)
            for (const r of ranges(
              code,
              state.sliceDoc(language.from, language.to).split(/\s/)[0],
            )) {
              marks.push(
                Decoration.mark({ class: r.style }).range(
                  node.from + r.from,
                  node.from + r.to,
                ),
              )
            }
          }
        }
        if (active || node.to > line.to) return
        if (
          node.name === 'ListMark' &&
          /^[-*+]$/.test(state.sliceDoc(node.from, node.to))
        ) {
          const task = /^\s+\[[ xX]\] /.test(state.sliceDoc(node.to, line.to))
          marks.push(
            Decoration.replace(task ? {} : { widget: new Marker(false) }).range(
              node.from,
              node.to + Number(task),
            ),
          )
        } else if (node.name === 'TaskMarker') {
          marks.push(
            Decoration.replace({
              widget: new Marker(
                true,
                state.sliceDoc(node.from + 1, node.from + 2) !== ' ',
              ),
            }).range(node.from, node.to),
          )
        } else if (
          node.name === 'Link' &&
          state.sliceDoc(node.from, node.to).includes('](')
        ) {
          const close = state.sliceDoc(node.from, node.to).lastIndexOf('](')
          marks.push(
            Decoration.replace({}).range(node.from, node.from + 1),
            Decoration.replace({}).range(node.from + close, node.to),
          )
        } else if (
          /^(HeaderMark|QuoteMark|EmphasisMark|StrikethroughMark|CodeMark)$/.test(
            node.name,
          )
        ) {
          if (node.node.parent?.name === 'FencedCode') return
          const space =
            (node.name === 'HeaderMark' || node.name === 'QuoteMark') &&
            state.sliceDoc(node.to, node.to + 1) === ' '
          marks.push(
            Decoration.replace({}).range(node.from, node.to + Number(space)),
          )
        }
      },
    })
  }
  return Decoration.set(marks, true)
}
const live = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet
    constructor(view: EditorView) {
      this.decorations = decorate(view)
    }
    update(update: import('@codemirror/view').ViewUpdate) {
      if (
        update.docChanged ||
        update.selectionSet ||
        update.viewportChanged ||
        syntaxTree(update.startState) !== syntaxTree(update.state)
      )
        this.decorations = decorate(update.view)
    }
  },
  { decorations: (v) => v.decorations },
)

const preferences = new Compartment()
export function editorOptions(opts: {
  lines: boolean
  wrap: boolean
  tabs: number
  spell: boolean
}) {
  return preferences.reconfigure([
    opts.wrap ? EditorView.lineWrapping : [],
    opts.lines ? lineNumbers() : [],
    EditorState.tabSize.of(opts.tabs),
    EditorView.contentAttributes.of({ spellcheck: String(opts.spell) }),
  ])
}
const formatting = new Compartment()
export const changeMode = (enabled: boolean) =>
  formatting.reconfigure(enabled ? live : [])

export function createState(doc: string) {
  return EditorState.create({
    doc,
    extensions: [
      minimalSetup,
      markdown({ extensions: GFM }),
      search({ top: true }),
      keymap.of(searchKeymap.filter((k) => k.key !== 'Mod-f')),
      preferences.of(EditorView.lineWrapping),
      EditorView.contentAttributes.of({ 'aria-label': 'Markdown editor' }),
      formatting.of(live),
    ],
  })
}
