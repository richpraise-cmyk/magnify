import { useEffect, useState } from 'react'
import { CheckCircle2, AlertTriangle, XCircle, X } from 'lucide-react'
import { useApp } from '../store'
import { soundCheck, plannedTotal, youtubeChapters, type Issue } from '@shared/soundcheck'
import { fmtClock } from '@shared/time'

export function SoundCheck() {
  const s = useApp()
  const [missing, setMissing] = useState<string[] | null>(null)
  const [run, setRun] = useState(0)
  useEffect(() => {
    let live = true
    setMissing(null)
    void window.lumina.missingMedia(useApp.getState().media.filter((m) => m.kind !== 'live').map((m) => m.file)).then((m) => live && setMissing(m))
    return () => { live = false }
  }, [run])
  const issues: Issue[] =
    missing === null
      ? []
      : soundCheck({
          schedule: s.schedule, songs: s.songs, media: s.media, missingFiles: missing, bgId: s.bgId, logoId: s.logoId,
          outputOpen: s.outputs.output, stageOpen: s.outputs.stage, listening: s.listening === 'on', serviceMinutes: s.serviceMinutes
        })
  const blocks = issues.filter((i) => i.level === 'block').length
  const warns = issues.filter((i) => i.level === 'warn').length
  const close = (): void => s.setUi({ soundCheckOpen: false })
  return (
    <div className="modal-back" onClick={close}>
      <div className="modal sc-modal" onClick={(e) => e.stopPropagation()}>
        <div className="sc-head">
          <div>
            <h3>Sound check</h3>
            <div className={`sc-sum ${blocks ? 'bad' : warns ? 'mid' : 'good'}`}>
              {missing === null ? 'Checking…' : blocks ? `${blocks} to fix before service` : warns ? `Ready, with ${warns} thing${warns > 1 ? 's' : ''} to look at` : 'Ready for service'}
            </div>
          </div>
          <button className="btn sm" onClick={() => setRun(run + 1)}>Run again</button>
          <button className="x-btn" onClick={close} title="Close"><X size={16} /></button>
        </div>
        <div className="sc-list">
          {issues.map((i, k) => (
            <div className={`sc-row ${i.level}`} key={k}>
              <span className="sc-ico">{i.level === 'ok' ? <CheckCircle2 size={17} /> : i.level === 'warn' ? <AlertTriangle size={17} /> : <XCircle size={17} />}</span>
              <span className="sc-area">{i.area}</span>
              <span className="sc-main"><b>{i.title}</b>{i.detail && <small>{i.detail}</small>}</span>
              {i.itemId && <button className="btn sm" onClick={() => { s.select(i.itemId!); close() }}>Open item</button>}
            </div>
          ))}
        </div>
        <label className="sc-foot">
          Service length
          <input type="number" min={1} max={480} value={s.serviceMinutes} onChange={(e) => s.setServiceMinutes(+e.target.value)} /> min
          <span className="muted">Planned: {plannedTotal(s.schedule)} min. Set minutes on each item in the middle panel.</span>
        </label>
      </div>
    </div>
  )
}

export function ReportBody() {
  const s = useApp()
  const end = s.runEnd ?? Date.now()
  const log = s.runLog
  const rows = log.map((e, i) => {
    const stop = i + 1 < log.length ? log[i + 1].at : end
    const it = s.schedule.find((x) => x.id === e.itemId)
    return { title: e.title, planned: it?.minutes ?? 0, secs: Math.max(0, Math.round((stop - e.at) / 1000)) }
  })
  const totalSecs = rows.reduce((n, r) => n + r.secs, 0)
  const chapters = youtubeChapters(log)
  const diff = (r: { planned: number; secs: number }): string => {
    if (!r.planned) return ''
    const d = Math.round(r.secs / 60 - r.planned)
    return d === 0 ? 'on time' : d > 0 ? `${d} min over` : `${-d} min under`
  }
  return (
    <div className="rep-body">
        <div className="sc-head">
          <div>
            <h3>Service report</h3>
            <div className="muted">{log.length ? `${rows.length} items on screen · ${fmtClock(totalSecs)} total${s.runEnd ? ' · finished' : ' · running'}` : 'Nothing has gone on screen yet.'}</div>
          </div>
          <button className="btn sm" disabled={!log.length || !!s.runEnd} onClick={s.finishRun}>Finish service</button>
          <button className="btn sm" disabled={!log.length} onClick={() => confirm('Clear the timing log?') && s.resetRunLog()}>Start new log</button>
        </div>
        {log.length > 0 && (
          <table className="rep-table">
            <thead><tr><th>Item</th><th>Planned</th><th>Actual</th><th /></tr></thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i}><td>{r.title}</td><td>{r.planned ? `${r.planned} min` : '–'}</td><td>{fmtClock(r.secs)}</td><td className="muted">{diff(r)}</td></tr>
              ))}
            </tbody>
          </table>
        )}
        <div className="rep-chap">
          <b>YouTube chapters</b>
          <small className="muted">Press Go live when the stream starts so the times line up. YouTube needs at least 3 chapters.</small>
          <textarea readOnly value={chapters || 'Chapters appear once three or more items have been on screen.'} />
          <button className="btn sm" disabled={!chapters} onClick={() => void navigator.clipboard.writeText(chapters).then(() => s.notify('Chapters copied'))}>Copy</button>
        </div>
    </div>
  )
}
