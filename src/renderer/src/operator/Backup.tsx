import { useEffect, useState } from 'react'
import { ShieldCheck } from 'lucide-react'
import { useApp } from '../store'
import { Popover } from './Popover'

function ago(t: number | null): string {
  if (!t) return 'never'
  const m = Math.round((Date.now() - t) / 60000)
  if (m < 1) return 'just now'
  if (m < 60) return `${m} min ago`
  if (m < 48 * 60) return `${Math.round(m / 60)} h ago`
  return `${Math.round(m / 1440)} days ago`
}

export function BackupPanel() {
  const [st, setSt] = useState<{ folder: string | null; last: number | null } | null>(null)
  const [msg, setMsg] = useState('')
  const refresh = (): void => void window.lumina.backupStatus().then(setSt)
  useEffect(refresh, [])
  const say = (r: { ok: boolean; error?: string } | null): void => {
    if (r) setMsg(r.ok ? 'Backup saved.' : (r.error ?? 'Backup failed.'))
    refresh()
  }
  return (
    <div className="pop-body bk-pop">
      <h4>Automatic backup</h4>
      <p className="muted">Once a day Magnify copies your songs, service, templates and settings into a folder you choose. A USB stick or a OneDrive / Google Drive folder is ideal.</p>
      {st?.folder ? (
        <>
          <div className="bk-path">Folder: {st.folder}</div>
          <small className="muted">Last backup: {ago(st.last)}</small>
          <div className="row-btns tight">
            <button className="btn sm grow" onClick={() => void window.lumina.backupRun().then(say)}>Back up now</button>
            <button className="btn sm grow" onClick={() => void window.lumina.backupChoose().then(say)}>Change folder</button>
          </div>
          <button className="btn sm" onClick={() => void window.lumina.backupOff().then(refresh)}>Turn off</button>
        </>
      ) : (
        <button className="btn primary" onClick={() => void window.lumina.backupChoose().then(say)}>Choose backup folder</button>
      )}
      <button
        className="btn sm"
        onClick={() =>
          void window.lumina.backupRestore().then((r) => {
            if (r.message) useApp.getState().notify(r.message)
            setMsg(r.message)
          })
        }
      >
        Restore from a backup…
      </button>
      {msg && <small className="muted">{msg}</small>}
    </div>
  )
}

/** Where Magnify keeps its Bibles and songs, with a way to bring Bibles back from an older library file. */
export function DataPanel() {
  const [info, setInfo] = useState<{ dir: string; bibles: string[] } | null>(null)
  const [msg, setMsg] = useState('')
  const bibles = useApp((s) => s.bibles)
  useEffect(() => { void window.lumina.dataInfo().then(setInfo) }, [bibles])
  return (
    <div className="pop-body bk-pop">
      <h4>Your Bibles and data</h4>
      <p className="muted">{info ? `${info.bibles.length} Bible${info.bibles.length === 1 ? '' : 's'} installed.` : 'Checking…'} If a translation you added is missing, it is usually because Magnify opened a different data folder (for example after switching between the installed app and the source version, or to another Windows user). Pick the old library file below to bring it back.</p>
      {info && <div className="bk-path">Folder: {info.dir}</div>}
      <div className="row-btns tight">
        <button className="btn sm grow" onClick={() => void window.lumina.dataOpen()}>Open data folder</button>
        <button className="btn sm grow" onClick={() => void window.lumina.dataRecoverBibles().then((r) => { if (r.message) { setMsg(r.message); useApp.getState().notify(r.message) } void useApp.getState().refreshBibles() })}>Bring back Bibles…</button>
      </div>
      {msg && <small className="muted">{msg}</small>}
      <small className="muted">Old library files are named <b>magnify.db</b> or <b>lumina.db</b> (inside a Magnify or older Lumina data folder), or <b>magnify-library.db</b> (in your backup folder, saved weekly).</small>
    </div>
  )
}

export function BackupChip() {
  return (
    <Popover
      trigger={(open, toggle) => (
        <button className={`chip-btn ${open ? 'open' : ''}`} onClick={toggle} title="Backup">
          <ShieldCheck size={16} />
          <span className="chip-text">
            <b>Backup</b>
          </span>
        </button>
      )}
    >
      {() => <BackupPanel />}
    </Popover>
  )
}
