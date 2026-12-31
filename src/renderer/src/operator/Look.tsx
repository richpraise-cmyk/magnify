import { memo, useCallback, useEffect, useMemo, useState } from 'react'
import { Check, Copy, Film, Megaphone, Pause, Pencil, Play, Plus, Sparkles, Square, Timer, Trash2, Upload, X } from 'lucide-react'
import type { Background, MediaFile, Slide, Theme } from '@shared/types'
import { mediaUrl } from '@shared/themes'
import { useApp, useLook, allBackgrounds, allThemes } from '../store'
import { Thumb } from '../canvas/Canvas'
import { fmtClock } from '@shared/time'

const SAMPLE: Slide = {
  id: 'sample',
  kind: 'text',
  label: 'Sample',
  lines: ['Amazing grace', 'how sweet the sound']
}

/** Shows which look the selected service item uses, and lets you reset overrides. */
function ItemStrip() {
  const item = useApp((s) => s.schedule.find((i) => i.id === s.selectedId))
  if (!item) return <p className="muted pad">Select a service item to style just that item.</p>
  return (
    <div className="strip">
      <span>
        Styling <b>{item.title}</b>
        {item.themeId || item.bgId ? ' — custom look' : ' — uses the default look'}
      </span>
      {(item.themeId || item.bgId) && (
        <button
          className="btn sm"
          onClick={() => {
            const a = useApp.getState()
            a.setItemTheme(item.id, null)
            a.setItemBackground(item.id, null)
          }}
        >
          Reset
        </button>
      )}
    </div>
  )
}

// ───────────── Themes ─────────────

export function ThemesPanel() {
  const customThemes = useApp((s) => s.customThemes)
  const themeId = useApp((s) => s.themeId)
  const selectedId = useApp((s) => s.selectedId)
  const itemTheme = useApp((s) => s.schedule.find((i) => i.id === s.selectedId)?.themeId)
  const media = useApp((s) => s.media)
  const a = useApp.getState
  const bgs = allBackgrounds(media)
  return (
    <>
      <div className="panel-head">
        <h3>Themes</h3>
        <button className="btn sm primary" onClick={() => a().setUi({ editingTheme: 'new' })}>
          <Plus size={14} /> New
        </button>
      </div>
      <ItemStrip />
      <div className="tiles">
        {allThemes(customThemes).map((t) => {
          const bg = bgs.find((b) => b.id === t.defaultBg) ?? bgs[0]
          return (
            <div key={t.id} className={`tile ${themeId === t.id ? 'active' : ''} ${itemTheme === t.id ? 'item-active' : ''}`} onClick={() => a().setTheme(t.id)}>
              <div className="tile-thumb">
                <Thumb slide={SAMPLE} mode="show" theme={t} background={bg} />
                {themeId === t.id && <span className="check"><Check size={13} /></span>}
              </div>
              <div className="tile-foot">
                <span className="tile-name">{t.name}</span>
                <span className="tile-actions">
                  {selectedId && (
                    <button title="Use for the selected item only" onClick={(e) => { e.stopPropagation(); a().setItemTheme(selectedId, t.id) }}>
                      This item
                    </button>
                  )}
                  <button title={t.builtin ? 'Customize (makes a copy)' : 'Edit'} onClick={(e) => { e.stopPropagation(); a().setUi({ editingTheme: t.id }) }}>
                    {t.builtin ? <Copy size={12} /> : <Pencil size={12} />}
                  </button>
                  {!t.builtin && (
                    <button className="del" title="Delete" onClick={(e) => { e.stopPropagation(); a().deleteTheme(t.id) }}>
                      <Trash2 size={12} />
                    </button>
                  )}
                </span>
              </div>
            </div>
          )
        })}
      </div>
      <p className="muted pad">A theme controls the text: font, size, color, shadow and animation. The background is chosen separately.</p>
    </>
  )
}

// ───────────── Overlays: alerts and timers ─────────────

const ALERTS = [
  'Please silence your phones',
  'Nursery: please check your pager',
  'Welcome! Visitors, please see the front desk',
  'Offering is now being received'
]
const MINUTES = [1, 3, 5, 10, 15, 30, 45, 60, 90]

function Where({ kind }: { kind: 'Alert' | 'Timer' }) {
  const aud = useApp((s) => (kind === 'Alert' ? s.audience.showAlert : s.audience.showTimer))
  const stg = useApp((s) => (kind === 'Alert' ? s.stage.showAlert : s.stage.showTimer))
  const a = useApp.getState
  return (
    <div className="where">
      <span>Show on</span>
      <label><input type="checkbox" checked={aud} onChange={(e) => a().setAudience(kind === 'Alert' ? { showAlert: e.target.checked } : { showTimer: e.target.checked })} /> Main screen</label>
      <label><input type="checkbox" checked={stg} onChange={(e) => a().setStage(kind === 'Alert' ? { showAlert: e.target.checked } : { showTimer: e.target.checked })} /> Stage monitor</label>
    </div>
  )
}

export function OverlaysPanel() {
  const alert = useApp((s) => s.alert)
  const timer = useApp((s) => s.timer)
  const [text, setText] = useState('')
  const [label, setLabel] = useState('')
  const [secs, setSecs] = useState(300)
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(t)
  }, [])
  const a = useApp.getState
  const left = timer ? Math.max(0, Math.ceil((timer.endsAt - now) / 1000)) : 0
  return (
    <>
      <div className="panel-head"><h3>Overlays</h3></div>
      <p className="muted pad">Choose where each overlay appears. The countdown is for the stage monitor unless you tick “Main screen”.</p>

      <div className="box">
        <div className="box-title"><Megaphone size={15} /> Alert message {alert && <span className="badge-on">showing</span>}</div>
        <input className="field" placeholder="Type a message…" value={text} onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && text.trim() && a().showAlert(text.trim())} />
        <div className="chips">
          {ALERTS.map((m) => (
            <button key={m} className="chip" onClick={() => setText(m)}>{m}</button>
          ))}
        </div>
        <Where kind="Alert" />
        <div className="row-btns">
          <button className="btn primary grow" disabled={!text.trim()} onClick={() => a().showAlert(text.trim())}>Show alert</button>
          <button className="btn" disabled={!alert} onClick={() => a().hideAlert()}>Hide</button>
        </div>
      </div>

      <div className="box">
        <div className="box-title"><Timer size={15} /> Countdown timer {timer && <span className="badge-on">{fmtClock(left)}</span>}</div>
        <div className="chips">
          {MINUTES.map((m) => (
            <button key={m} className={`chip ${secs === m * 60 ? 'on' : ''}`} onClick={() => setSecs(m * 60)}>{m} min</button>
          ))}
        </div>
        <div className="custom-time">
          <span>Or set your own</span>
          {([['h', 3600, 9], ['m', 60, 59], ['s', 1, 59]] as const).map(([u, unit, max]) => (
            <label key={u}>
              <input
                type="number" min={0} max={max}
                value={Math.floor((secs % (unit * (u === 'h' ? 1e6 : u === 'm' ? 60 : 60))) / unit)}
                onChange={(e) => {
                  const v = Math.max(0, Math.min(max, Math.floor(+e.target.value || 0)))
                  const cur = Math.floor((secs % (unit * (u === 'h' ? 1e6 : 60))) / unit)
                  setSecs(Math.max(1, secs + (v - cur) * unit))
                }}
              />
              {u === 'h' ? 'hr' : u === 'm' ? 'min' : 'sec'}
            </label>
          ))}
        </div>
        <input className="field" placeholder="Label (optional): Service starts in" value={label} onChange={(e) => setLabel(e.target.value)} />
        <Where kind="Timer" />
        <div className="row-btns">
          <button className="btn primary grow" onClick={() => a().startTimer(secs, label.trim())}>Start {fmtClock(secs)} timer</button>
          <button className="btn" disabled={!timer} onClick={() => a().stopTimer()}><X size={14} /> Stop</button>
        </div>
      </div>
    </>
  )
}

