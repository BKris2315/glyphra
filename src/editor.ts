import { EditorState, Compartment } from '@codemirror/state'
import {
  EditorView,
  Decoration,
  type DecorationSet,
  ViewPlugin,
} from '@codemirror/view'
import { syntaxTree } from '@codemirror/language'
import { markdown } from '@codemirror/lang-markdown'
import { GFM } from '@lezer/markdown'
import { minimalSetup } from 'codemirror'
import { search, searchKeymap } from '@codemirror/search'
import { keymap } from '@codemirror/view'

const styles: Record<string, string> = {
  StrongEmphasis: 'strong',
  Emphasis: 'italic',
  Strikethrough: 'strike',
  InlineCode: 'inlineCode',
  Link: 'link',
  Blockquote: 'quote',
  TaskMarker: 'task',
}

function decorate(view: EditorView) {
  const { state } = view
  const marks: import('@codemirror/state').Range<Decoration>[] = []
  for (const { from, to } of view.visibleRanges) {
    syntaxTree(state).iterate({
      from,
      to,
      enter(node) {
        const heading = /^(?:ATX|Setext)Heading(\d)$/.exec(node.name)
        const style = heading ? 'heading h' + heading[1] : styles[node.name]
        if (style && node.to > node.from) {
          marks.push(
            Decoration.mark({ class: style }).range(node.from, node.to),
          )
        }
        if (
          /^(HeaderMark|QuoteMark|EmphasisMark|StrikethroughMark|CodeMark)$/.test(
            node.name,
          )
        ) {
          const line = state.doc.lineAt(node.from)
          if (
            !state.selection.ranges.some(
              (r) => r.from <= line.to && r.to >= line.from,
            ) &&
            node.to <= line.to
          ) {
            const space =
              (node.name === 'HeaderMark' || node.name === 'QuoteMark') &&
              state.sliceDoc(node.to, node.to + 1) === ' '
            marks.push(
              Decoration.replace({}).range(node.from, node.to + Number(space)),
            )
          }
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
      keymap.of(searchKeymap),
      EditorView.lineWrapping,
      EditorView.contentAttributes.of({ 'aria-label': 'Markdown editor' }),
      formatting.of(live),
    ],
  })
}
