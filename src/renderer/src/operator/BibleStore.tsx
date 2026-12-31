import { useMemo, useState } from 'react'
import { Check, Download, X } from 'lucide-react'
import { BIBLE_CATALOG } from '@shared/bibleCatalog'
import { useApp } from '../store'

/** Download more Bibles from GitHub (needs internet), or paste the address of any Bible JSON file. */
export function BibleStore() {
  const open = useApp((s) => s.bibleStoreOpen)
  const bibles = useApp((s) => s.bibles)
  const installed = useMemo(() => new Set(bibles.map((b) => b.id)), [bibles])
  const [busy, setBusy] = useState<string | null>(null)
  const [url, setUrl] = useState('')
  if (!open) return null
  const close = () => useApp.getState().setUi({ bibleStoreOpen: false })
  const get = async (key: string, name?: string) => {
    setBusy(key)
    const ok = await useApp.getState().downloadBible(key, name)
    setBusy(null)
    if (ok && key === url) setUrl('')
  }
  return (
    <div className="modal-backdrop" onMouseDown={close}>
      <div className="modal report" onMouseDown={(e) => e.stopPropagation()}>
        <div className="panel-head">
          <h3>More Bibles</h3>
          <button className="icon-btn sm" onClick={close}><X size={15} /></button>
        </div>
        <p className="muted pad">Downloaded from GitHub (internet needed). Only free and public-domain translations are listed. Modern copyrighted versions such as NIV or ESV need a licence and are not included.</p>
        <div className="store-list">
          {BIBLE_CATALOG.map((b) => (
            <div key={b.id} className="store-row">
              <span className="lib-main"><b>{b.name}</b><small>{b.lang}{b.note ? ` · ${b.note}` : ''}</small></span>
              {installed.has(b.id) ? (
                <span className="store-done"><Check size={14} /> Installed</span>
              ) : (
                <button className="btn sm" disabled={!!busy} onClick={() => void get(b.id)}>
                  <Download size={13} /> {busy === b.id ? 'Downloading…' : 'Download'}
                </button>
              )}
            </div>
          ))}
        </div>
        <div className="store-url">
          <label className="muted">Or paste the address of a Bible file on GitHub (.json or .txt)</label>
          <div className="row-btns">
            <input className="field" placeholder="https://github.com/…/Bible.json" value={url} onChange={(e) => setUrl(e.target.value)} />
            <button className="btn primary" disabled={!url.trim() || !!busy} onClick={() => void get(url.trim())}>
              {busy === url ? 'Downloading…' : 'Get'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
