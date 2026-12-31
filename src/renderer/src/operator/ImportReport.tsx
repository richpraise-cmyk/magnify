import { Copy, X } from 'lucide-react'
import { useApp } from '../store'

/** Shows what an import found. The text can be copied and sent to the developer if something did not import. */
export function ImportReport() {
  const text = useApp((s) => s.importReport)
  if (!text) return null
  const close = () => useApp.getState().setUi({ importReport: null })
  return (
    <div className="modal-backdrop" onMouseDown={close}>
      <div className="modal report" onMouseDown={(e) => e.stopPropagation()}>
        <div className="panel-head">
          <h3>Import report</h3>
          <button className="icon-btn sm" onClick={close}><X size={15} /></button>
        </div>
        <p className="muted pad">Only file names, table names and counts are listed here, never song words. If songs are missing, copy this and send it to your developer.</p>
        <textarea className="field report-text" readOnly value={text} onFocus={(e) => e.currentTarget.select()} />
        <div className="bible-actions">
          <button className="btn primary" onClick={() => void navigator.clipboard.writeText(text)}><Copy size={14} /> Copy report</button>
          <button className="btn" onClick={close}>Close</button>
        </div>
      </div>
    </div>
  )
}
