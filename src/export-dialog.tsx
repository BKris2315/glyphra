import { useEffect, useState } from 'react'
import { FileText, FileCode, FileType2, Printer, Download } from 'lucide-react'
import { Modal } from './dialogs'
import { filename, formats, needsOffice, type Extension } from './export'
import { officeAvailable } from './native'

export function ExportDialog({
  name,
  close,
  submit,
  print,
}: {
  name: string
  close: () => void
  submit: (ext: Extension) => Promise<void>
  print: () => void
}) {
  const [format, select] = useState<Extension>('html')
  const [office, setOffice] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, warn] = useState('')
  useEffect(() => {
    void officeAvailable()
      .then(setOffice)
      .catch(() => setOffice(false))
  }, [])
  async function start() {
    setBusy(true)
    try {
      await submit(format)
      close()
    } catch (e) {
      warn(String(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal
      title="Export a copy"
      close={() => {
        if (!busy) close()
      }}
    >
      <div className="options">
        <div className="formats">
          {(Object.keys(formats) as Extension[]).map((ext) => (
            <button
              key={ext}
              aria-pressed={ext === format}
              disabled={busy || (needsOffice(ext) && !office)}
              onClick={() => {
                select(ext)
                warn('')
              }}
            >
              {ext === 'html' || ext === 'tex' ? (
                <FileCode />
              ) : ext.startsWith('doc') ? (
                <FileType2 />
              ) : (
                <FileText />
              )}
              <span>
                {formats[ext]}
                <small>.{ext}</small>
              </span>
            </button>
          ))}
        </div>
        <p>
          {format === 'md' || format === 'markdown'
            ? 'Exact Markdown source, including unsaved edits and original line endings.'
            : format === 'html'
              ? 'Styled offline HTML with inert links. Math and diagrams remain source text.'
              : 'Text and common formatting. Images use descriptions, and math and diagrams stay as source text.'}
        </p>
        {!office && (
          <p>
            Direct PDF and legacy DOC conversion require LibreOffice on desktop.
            For PDF you can also use your system print dialog.
          </p>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="export-name">{filename(name, format)}</div>
        <div className="row">
          <button onClick={print} disabled={busy}>
            <Printer />
            Print
          </button>
          <div className="space" />
          <button className="primary" onClick={start} disabled={busy}>
            <Download />
            {busy ? 'Exporting…' : 'Export copy'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
