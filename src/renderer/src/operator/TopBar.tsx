import { MOD } from '../platform'
import { useEffect, useState } from 'react'
import { MonitorPlay, Presentation, Redo2, Search, Settings, Undo2 } from 'lucide-react'
import type { RemoteInfo, StageConfig } from '@shared/types'
import { useApp, type Page } from '../store'
import { Popover } from './Popover'
import { ListenChip } from './Listen'
import { soundCheck } from '@shared/soundcheck'
import { Logo } from '../brand/Logo'
import { BRANDS, brandOf } from '@shared/brands'

function useDisplayChoice() {
  const displays = useApp((s) => s.displays)
  const [target, setTarget] = useState('window')
  // Default to the first external display if there is one, otherwise a test window.
  useEffect(() => {
    const ext = displays.find((d) => !d.primary)
    setTarget((cur) =>
      cur !== 'window' && displays.some((d) => String(d.id) === cur) ? cur : ext ? String(ext.id) : 'window'
    )
  }, [displays])
  return { displays, target, setTarget, id: target === 'window' ? null : Number(target) }
}

function Picker({
  displays,
  value,
  onChange
}: {
  displays: ReturnType<typeof useDisplayChoice>['displays']
  value: string
  onChange: (v: string) => void
}) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)}>
      {displays.map((d) => (
        <option key={d.id} value={String(d.id)}>
          {d.label} · {d.width}×{d.height}
        </option>
      ))}
      <option value="window">Window (for testing)</option>
    </select>
  )
}

function BrowserSource() {
  const [info, setInfo] = useState<RemoteInfo | null>(null)
  useEffect(() => { void window.lumina.getRemoteInfo().then(setInfo) }, [])
  if (!info) return null
  const copy = (u: string): void => { void navigator.clipboard.writeText(u) }
  return (
    <div className="box">
      <div className="box-title">Browser source (OBS, vMix)</div>
      <p className="muted">Add a Browser source of 1920×1080 with this address to stream or record the output. Tools like OBS (with the NDI plugin) or vMix can turn it into NDI.</p>
      <div className="row-btns tight">
        <button className="btn sm grow" onClick={() => copy(info.outUrl)}>Copy address</button>
        <button className="btn sm grow" onClick={() => copy(info.outAlphaUrl)} title="Text only, transparent background, for overlays">Copy transparent</button>
      </div>
    </div>
  )
}

export function OutputPanel({ close }: { close?: () => void }) {
  const outputs = useApp((s) => s.outputs)
  const c = useDisplayChoice()
  return (
    <div className="pop-body">
      <h4>Audience output</h4>
      <p className="muted">Choose the projector or TV, then start. Unplugging it is handled safely.</p>
      <Picker displays={c.displays} value={c.target} onChange={c.setTarget} />
      {outputs.output ? (
        <button className="btn danger wide" onClick={() => { window.lumina.closeOutput(); close?.() }}>Stop output</button>
      ) : (
        <button className="btn primary wide" onClick={() => { window.lumina.openOutput(c.id); close?.() }}>Start output</button>
      )}
      <ExtraOutput />
      <BrowserSource />
    </div>
  )
}

/** A second screen showing exactly what the main output shows: a lobby, overflow room, cry room or a capture PC. */
function ExtraOutput() {
  const outputs = useApp((s) => s.outputs)
  const c = useDisplayChoice()
  return (
    <>
      <div className="box-title">Second screen (lobby, overflow, capture PC)</div>
      <p className="muted">Shows the same picture as the main output on another display. Live feeds and videos play on it too.</p>
      <Picker displays={c.displays} value={c.target} onChange={c.setTarget} />
      {outputs.output2 ? (
        <button className="btn danger wide" onClick={() => window.lumina.closeOutput2()}>Stop second screen</button>
      ) : (
        <button className="btn wide" onClick={() => window.lumina.openOutput2(c.id)}>Start second screen</button>
      )}
    </>
  )
}

export function StagePanel({ close }: { close?: () => void }) {
  const outputs = useApp((s) => s.outputs)
  const c = useDisplayChoice()
  return (
    <div className="pop-body">
      <h4>Stage monitor</h4>
      <p className="muted">A confidence screen for the worship leader or preacher: current line, next line, clock, timer.</p>
      <StageControls />
      <Picker displays={c.displays} value={c.target} onChange={c.setTarget} />
      {outputs.stage ? (
        <button className="btn danger wide" onClick={() => { window.lumina.closeStage(); close?.() }}>Close stage monitor</button>
      ) : (
        <button className="btn primary wide" onClick={() => { window.lumina.openStage(c.id); close?.() }}>Open stage monitor</button>
      )}
    </div>
  )
}

export function RemotePanel() {
  const [info, setInfo] = useState<RemoteInfo | null | undefined>(undefined)
  useEffect(() => { void window.lumina.getRemoteInfo().then(setInfo) }, [])
  return (
    <div className="pop-body center">
      <h4>Control from your phone</h4>
      {info === undefined && <p className="muted">Loading…</p>}
      {info === null && <p className="muted">The remote server could not start.</p>}
      {info && (
        <>
          <img src={info.qr} width={200} height={200} alt="QR code" className="qr" />
          <p className="muted">Scan with your phone camera. The phone must be on the same Wi-Fi.</p>
          <code>{info.url}</code>
        </>
      )}
    </div>
  )
}

export function BrandPanel({ close }: { close?: () => void }) {
  const brand = useApp((s) => s.brand)
  return (
    <div className="pop-body">
      <h4>Colour theme</h4>
      <p className="muted">Choose the colours of Magnify and of the projector logo screen. You can change this any time.</p>
      <div className="brand-list">
        {BRANDS.map((x) => (
          <button key={x.id} className={`brand-opt ${x.id === brand ? 'on' : ''}`} onClick={() => { useApp.getState().setBrand(x.id); close?.() }}>
            <i className="theme-dot" style={{ background: `linear-gradient(135deg, ${x.swatch[0]}, ${x.swatch[1]})` }} />
            <span className="brand-opt-text"><b>{x.name}</b><small>{x.tagline}</small></span>
            <span className="swatches">{x.swatch.map((c) => <i key={c} style={{ background: c }} />)}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

function OutputChip() {
  const outputs = useApp((s) => s.outputs)
  return (
    <Popover
      trigger={(open, toggle) => (
        <button className={`chip-btn ${outputs.output ? 'on' : ''} ${open ? 'open' : ''}`} onClick={toggle}>
          <MonitorPlay size={16} />
          <span className="chip-text">
            <b>Output</b>
            <small>{outputs.output ? 'Running' : 'Off'}</small>
          </span>
          <span className={`status-dot ${outputs.output ? 'live' : ''}`} />
        </button>
      )}
    >
      {(close) => <OutputPanel close={close} />}
    </Popover>
  )
}

const STAGE_TOGGLES: [keyof StageConfig, string][] = [
  ['showCurrent', 'Current slide'],
  ['showNext', 'Next slide'],
  ['showStatus', 'Status and slide name'],
  ['showClock', 'Clock'],
  ['showStopwatch', 'Stopwatch'],
  ['showTimer', 'Countdown timer'],
  ['showAlert', 'Alerts']
]

/** What the preacher or worship leader sees. Nothing here reaches the audience screen. */
function StageControls() {
  const cfg = useApp((s) => s.stage)
  const [msg, setMsg] = useState('')
  const set = useApp.getState().setStage
  return (
    <div className="stage-controls">
      <div className="stage-checks">
        {STAGE_TOGGLES.map(([k, label]) => (
          <label key={k}>
            <input type="checkbox" checked={cfg[k] as boolean} onChange={(e) => set({ [k]: e.target.checked })} /> {label}
          </label>
        ))}
      </div>
      <label className="stage-size">
        Text size <em>{cfg.textScale}%</em>
        <input type="range" min={60} max={140} step={5} value={cfg.textScale} onChange={(e) => set({ textScale: +e.target.value })} />
      </label>
      <label className="stage-size">
        Message to the speaker
        <div className="row-btns">
          <input className="field" value={msg} placeholder="e.g. Wrap up in 2 minutes" onChange={(e) => setMsg(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && msg.trim() && set({ message: msg.trim(), messageRev: cfg.messageRev + 1 })} />
          <button className="btn sm primary" disabled={!msg.trim()} onClick={() => set({ message: msg.trim(), messageRev: cfg.messageRev + 1 })}>Send</button>
          <button className="btn sm" disabled={!cfg.message} onClick={() => { set({ message: '' }); setMsg('') }}>Clear</button>
        </div>
        <div className="row-btns tight">
          <select value={cfg.messageColor} onChange={(e) => set({ messageColor: e.target.value as typeof cfg.messageColor })}>
            <option value="amber">Amber</option><option value="red">Red</option><option value="green">Green</option>
            <option value="blue">Blue</option><option value="white">White</option>
          </select>
          <label className="muted">Flash <input type="number" min={0} max={20} style={{ width: 52 }} value={cfg.messageFlash} onChange={(e) => set({ messageFlash: Math.max(0, Math.min(20, +e.target.value || 0)) })} /> ×</label>
        </div>
        {cfg.message && <small className="muted">Showing: {cfg.message}</small>}
      </label>
    </div>
  )
}

function StageChip() {
  const outputs = useApp((s) => s.outputs)
  return (
    <Popover
      trigger={(open, toggle) => (
        <button className={`chip-btn ${outputs.stage ? 'on' : ''} ${open ? 'open' : ''}`} onClick={toggle}>
          <Presentation size={16} />
          <span className="chip-text">
            <b>Stage</b>
            <small>{outputs.stage ? 'Open' : 'Off'}</small>
          </span>
          <span className={`status-dot ${outputs.stage ? 'live' : ''}`} />
        </button>
      )}
    >
      {(close) => <StagePanel close={close} />}
    </Popover>
  )
}

/** Always-there controls so you can run the screen from any page. */
function LiveStrip() {
  const title = useApp((s) => (s.live ? (s.schedule.find((i) => i.id === s.live!.itemId)?.title ?? '') : ''))
  const idx = useApp((s) => s.live?.index ?? -1)
  const mode = useApp((s) => s.mode)
  const a = useApp.getState
  return (
    <div className="livestrip">
      <span className={`ls-state ${mode === 'show' && title ? 'on' : ''}`}>
        {mode === 'show' && title ? <>On screen: <b>{title}</b> · slide {idx + 1}</> : mode === 'black' ? 'Screen is black' : mode === 'logo' ? 'Showing the logo' : 'Nothing on screen'}
      </span>
      <button className="btn sm" onClick={() => a().prev()}>Prev</button>
      <button className="btn sm primary" onClick={() => a().next()}>Next</button>
      <button className={`btn sm ${mode === 'clear' ? 'on' : ''}`} onClick={() => a().toggleMode('clear')}>Clear</button>
      <button className={`btn sm ${mode === 'black' ? 'on' : ''}`} onClick={() => a().toggleMode('black')}>Black</button>
      <button className={`btn sm ${mode === 'logo' ? 'on' : ''}`} onClick={() => a().toggleMode('logo')}>Logo</button>
    </div>
  )
}

export const PAGES: { id: Page; label: string }[] = [
  { id: 'operate', label: 'Operate' },
  { id: 'library', label: 'Library' },
  { id: 'themes', label: 'Themes' },
  { id: 'media', label: 'Media' },
  { id: 'reports', label: 'Reports' },
  { id: 'outputs', label: 'Outputs' }
]

/** Row 1: where you are. Row 2: what is on and whether the service is ready. */
export function TopBar() {
  const past = useApp((s) => s.past.length)
  const future = useApp((s) => s.future.length)
  const page = useApp((s) => s.page)
  const brand = useApp((s) => s.brand)
  const schedule = useApp((s) => s.schedule)
  const songs = useApp((s) => s.songs)
  const media = useApp((s) => s.media)
  const serviceMinutes = useApp((s) => s.serviceMinutes)
  const a = useApp.getState
  // quick readiness (the full Check also looks at files on disk)
  const issues = soundCheck({ schedule, songs, media, missingFiles: [], bgId: null, logoId: null, outputOpen: true, stageOpen: true, listening: true, serviceMinutes })
  const level = issues.some((i) => i.level === 'block') ? 'bad' : issues.some((i) => i.level === 'warn') ? 'mid' : 'good'
  return (
    <header className="topbar">
      <div className="navbar">
        <button className="brand" onClick={() => a().setUi({ page: 'operate' })} title="Back to Operate">
          <Logo size={24} />
          <span className="brand-name">MAGNIFY</span>
        </button>
        <nav className="navtabs">
          {PAGES.map((p) => (
            <button key={p.id} className={page === p.id ? 'active' : ''} onClick={() => a().setUi({ page: p.id, ...(p.id === 'library' || p.id === 'operate' ? {} : { editingSong: null }) })}>{p.label}</button>
          ))}
        </nav>
        <span className="spacer" />
        <button className="search-btn" onClick={() => a().setUi({ paletteOpen: true })}>
          <Search size={15} />
          <span>Find anything…</span>
          <kbd>{MOD} K</kbd>
        </button>
        <button className="icon-btn" disabled={!past} onClick={() => a().undo()} title={`Undo (${MOD}+Z)`}><Undo2 size={16} /></button>
        <button className="icon-btn" disabled={!future} onClick={() => a().redo()} title={`Redo (${MOD}+Shift+Z)`}><Redo2 size={16} /></button>
        <button className={`icon-btn ${page === 'settings' ? 'on' : ''}`} onClick={() => a().setUi({ page: 'settings' })} title="Settings: look, backup, phone remote, listening"><Settings size={16} /></button>
      </div>
      <div className="statusrow">
        <OutputChip />
        <StageChip />
        <ListenChip />
        <span className="spacer" />
        {page !== 'operate' && <LiveStrip />}
        <button className={`check-btn ${level}`} onClick={() => a().setUi({ soundCheckOpen: true })} title="Check everything before service">
          <i /> Sound check
        </button>
      </div>
    </header>
  )
}
