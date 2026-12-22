import { useEffect, useRef } from 'react'
import { isNote, resolve, type Location } from './workspace'
import 'katex/dist/katex.min.css'

function diagram(node: HTMLElement) {
  const text = node.textContent ?? ''
  if (text.length > 12000 || /%%\s*\{|^---/m.test(text)) return
  const frame = document.createElement('iframe')
  frame.title = 'Mermaid diagram'
  frame.setAttribute('sandbox', 'allow-scripts')
  // The fragment stays local. Document text is never interpolated into HTML.
  frame.src = '/diagram.html#' + encodeURIComponent(text)
  node.replaceWith(frame)
}

async function picture(node: HTMLElement, location: Location) {
  const entry = resolve(location, node.dataset.picture ?? '')
  if (!entry || isNote(entry.path)) return
  const ext = entry.path.split('.').pop()!.toLowerCase()
  try {
    const { bytes } = await entry.read()
    if (!node.isConnected) return
    const reader = new FileReader()
    reader.onload = () => {
      const img = new Image()
      img.alt = node.textContent ?? ''
      img.src = String(reader.result)
      node.replaceWith(img)
    }
    reader.readAsDataURL(
      new Blob([bytes], { type: 'image/' + (ext === 'jpg' ? 'jpeg' : ext) }),
    )
  } catch {
    node.title = 'Unable to read local image'
  }
}

export function Reading({
  html,
  location,
  onNote,
}: {
  html: string
  location?: Location
  onNote: (ref: string) => void
}) {
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    const root = ref.current!
    root.innerHTML = html
    const formulas = root.querySelectorAll<HTMLElement>('.math')
    if (formulas.length)
      void import('katex').then(({ default: katex }) => {
        formulas.forEach((node) => {
          if (!node.isConnected) return
          katex.render(node.textContent ?? '', node, {
            trust: false,
            throwOnError: false,
            displayMode: node.dataset.display === 'true',
            maxExpand: 500,
            maxSize: 20,
          })
        })
      })
    const timer = setTimeout(() => {
      if (location)
        root
          .querySelectorAll<HTMLElement>('[data-picture]')
          .forEach((node) => void picture(node, location))
      Array.from(root.querySelectorAll<HTMLElement>('pre.diagram'))
        .slice(0, 8)
        .forEach(diagram)
    }, 300)
    return () => clearTimeout(timer)
  }, [html, location])
  return (
    <article
      ref={ref}
      onClick={(event) => {
        const target = event.target as Element
        const note = target.closest<HTMLElement>('[data-note]')?.dataset.note
        if (note) onNote(note)
        const anchor = target.closest('a')
        if (anchor) {
          event.preventDefault()
          const id = anchor.getAttribute('href')?.slice(1)
          if (id)
            document.getElementById(id)?.scrollIntoView({ block: 'center' })
        }
      }}
    />
  )
}
