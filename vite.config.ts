import { defineConfig } from 'vite'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'

// WebKit restricts external scripts inside opaque-origin sandboxed frames.
// Pin the two local scripts by content and keep the frame fully self-contained.
function diagramPage() {
  const source = (file: string) =>
    readFileSync(new URL(file, import.meta.url), 'utf8').replace(/\r\n?/g, '\n')
  const scripts = [
    './node_modules/mermaid/dist/mermaid.min.js',
    './src/diagram.js',
  ].map(source)
  if (scripts.some((s) => /<\/script/i.test(s)))
    throw Error('Unsafe end tag in bundled diagram script')
  const hashes = scripts.map(
    (s) => "'sha256-" + createHash('sha256').update(s).digest('base64') + "'",
  )
  return source('./src/diagram.html')
    .replace('SCRIPT_HASHES', hashes.join(' '))
    .replace('SCRIPTS', () =>
      scripts.map((s) => '<script>' + s + '</script>').join(''),
    )
}
export default defineConfig({
  plugins: [
    {
      name: 'offline-diagrams',
      configureServer(server) {
        server.middlewares.use('/diagram.html', (_req, res) => {
          res.setHeader('Content-Type', 'text/html')
          res.end(diagramPage())
        })
      },
      generateBundle() {
        this.emitFile({
          type: 'asset',
          fileName: 'diagram.html',
          source: diagramPage(),
        })
      },
    },
  ],
})
