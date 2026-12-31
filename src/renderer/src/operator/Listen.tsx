import { useCallback, useEffect, useRef, useState } from 'react'
import { Check, Download, Mic, MicOff, X } from 'lucide-react'
import type { ListenModelId, ListenStatus } from '@shared/types'
import { formatRef } from '@shared/bible'
import { useApp } from '../store'
import { Popover } from './Popover'
import { Mic as MicCapture, listInputs } from '../listen/mic'
import { onHeard, resetListening } from '../listen/controller'
import { openDeepgram } from '../listen/deepgram'

// One microphone for the whole app, so listening carries on when the panel is closed.
const mic = new MicCapture()
let unsubText: (() => void) | null = null
const levelBus = { cb: null as ((v: number) => void) | null }

export async function startListening(model: ListenModelId, deviceId?: string): Promise<string | null> {
  useApp.setState({ listening: 'starting', heard: '' })
  const r = await window.lumina.listenStart(model)
  if (!r.ok) {
    useApp.setState({ listening: 'off' })
    return r.error ?? 'Could not start.'
  }
  resetListening()
  unsubText?.()
  unsubText = window.lumina.onListenText((t) => onHeard(t.text, t.final))
  try {
    await mic.start(deviceId, (v) => levelBus.cb?.(v))
  } catch (e) {
    await window.lumina.listenStop()
    unsubText?.()
    useApp.setState({ listening: 'off' })
    return `Could not open the microphone (${(e as Error).message}). Check that this computer allows apps to use the microphone.`
  }
  useApp.setState({ listening: 'on' })
  return null
}

let dg: { send(p: Float32Array): void; stop(): void } | null = null
let wantOnline = false
const DG_BASE = (): string | undefined => (window as unknown as { __DG_BASE?: string }).__DG_BASE

/** Online listening through Deepgram. Reconnects by itself if the internet blips. */
export async function startOnline(deviceId?: string): Promise<string | null> {
  const key = await window.lumina.listenKeyGet()
  if (!key) return 'Paste your Deepgram API key first.'
  useApp.setState({ listening: 'starting', heard: '' })
  resetListening()
  wantOnline = true
  const connect = async (): Promise<void> => {
    dg = await openDeepgram(key, (t, f) => onHeard(t, f), () => void lost(), DG_BASE())
  }
  const lost = async (): Promise<void> => {
    dg = null
    for (let i = 1; i <= 8 && wantOnline; i++) {
      useApp.setState({ heard: `Online connection lost. Reconnecting (${i})…` })
      await new Promise((r) => setTimeout(r, 2000))
      try { await connect(); useApp.setState({ heard: '' }); return } catch { /* try again */ }
    }
    if (wantOnline) { await stopListening(); useApp.getState().notify('Online listening stopped: no internet. Switch to offline mode in Settings → Listening.') }
  }
  try {
    await connect()
    await mic.start(deviceId, (v) => levelBus.cb?.(v), (pcm) => dg?.send(pcm))
  } catch (e) {
    wantOnline = false
    dg?.stop(); dg = null; mic.stop()
    useApp.setState({ listening: 'off' })
    return (e as Error).message
  }
  useApp.setState({ listening: 'on' })
  return null
}

export async function stopListening(): Promise<void> {
  wantOnline = false
  dg?.stop()
  dg = null
  mic.stop()
  unsubText?.()
  unsubText = null
  await window.lumina.listenStop()
  resetListening()
  useApp.setState({ listening: 'off' })
}

export function ListenPanel() {
  const listening = useApp((s) => s.listening)
  const heard = useApp((s) => s.heard)
  const log = useApp((s) => s.listenLog)
  const [status, setStatus] = useState<ListenStatus | null>(null)
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([])
  const [device, setDevice] = useState('')
  const [pick, setPick] = useState<ListenModelId>('accent')
  const [pct, setPct] = useState<number | null>(null)
  const [err, setErr] = useState('')
  const [mode, setMode] = useState<'offline' | 'online'>('offline')
  const [key, setKey] = useState('')
  const [keyNote, setKeyNote] = useState('')
  const bar = useRef<HTMLDivElement>(null)

  const refresh = useCallback(() => window.lumina.listenStatus().then(setStatus), [])
  useEffect(() => {
    void refresh()
    void window.lumina.storeGet('listenAuto').then((v) => { if (v === false) useApp.setState({ listenAuto: false }) })
    void window.lumina.storeGet('listenMode').then((m) => setMode(m === 'online' ? 'online' : 'offline'))
    void window.lumina.listenKeyGet().then((k) => setKey(k))
    void listInputs().then(setDevices)
    levelBus.cb = (v) => { if (bar.current) bar.current.style.width = `${Math.round(v * 100)}%` }
    const off = window.lumina.onListenProgress((p) => setPct(p.pct))
    return () => { levelBus.cb = null; off() }
  }, [refresh])

  const ready = status?.models.filter((m) => m.ready) ?? []
  const use = (ready.find((m) => m.id === pick) ?? ready[0])?.id
  const download = async (): Promise<void> => {
    setErr('')
    setPct(0)
    const r = await window.lumina.listenDownload(pick)
    setPct(null)
    if (!r.ok) setErr(`Download did not finish: ${r.error}. Check the internet connection and try again.`)
    void refresh()
  }

  const auto = useApp((st) => st.listenAuto)
  const autoBox = (
    <label className="chk">
      <input type="checkbox" checked={auto} onChange={(e) => { useApp.setState({ listenAuto: e.target.checked }); void window.lumina.storeSet('listenAuto', e.target.checked) }} />
      Follow along: when the speaker reads on, queue the next verse in Preview
    </label>
  )
  const pickMode = (m: 'offline' | 'online'): void => { setMode(m); void window.lumina.storeSet('listenMode', m) }
  const modeBar = (
    <div className="seg" role="group" aria-label="Listening engine">
      <button className={mode === 'offline' ? 'active' : ''} disabled={listening !== 'off'} onClick={() => pickMode('offline')}>Offline (private)</button>
      <button className={mode === 'online' ? 'active' : ''} disabled={listening !== 'off'} onClick={() => pickMode('online')}>Online (Deepgram)</button>
    </div>
  )
  if (!status) return <div className="pop-body"><p className="muted">Checking…</p></div>
  if (mode === 'online') {
    return (
      <div className="pop-body listen">
        <h4>Listen for scripture</h4>
        {modeBar}
        <p className="muted">The sound goes to Deepgram over the internet and the words come back in under a second, with better accuracy for accents. Needs a Deepgram account (they bill by the minute of audio). Matches still wait in the Preview for you to confirm.</p>
        <label className="l-field">Deepgram API key
          <input type="password" value={key} placeholder="Paste the key from console.deepgram.com" onChange={(e) => { setKey(e.target.value); setKeyNote('') }} disabled={listening !== 'off'} />
        </label>
        <div className="row-btns tight">
          <button className="btn sm" disabled={!key.trim() || listening !== 'off'} onClick={async () => {
            setKeyNote('Checking…')
            const r = await window.lumina.listenKeyTest(key)
            if (r.ok) await window.lumina.listenKeySet(key)
            setKeyNote(r.ok ? 'Key works and is saved on this computer.' : (r.error ?? 'Key not accepted.'))
          }}>Check and save key</button>
          {keyNote && <small className="muted">{keyNote}</small>}
        </div>
        <label className="l-field">Microphone
          <select value={device} onChange={(e) => setDevice(e.target.value)} disabled={listening !== 'off'}>
            <option value="">Default microphone</option>
            {devices.map((d) => <option key={d.deviceId} value={d.deviceId}>{d.label || 'Audio input'}</option>)}
          </select>
        </label>
        {listening === 'off' ? (
          <button className="btn primary wide" onClick={async () => { await window.lumina.listenKeySet(key); setErr((await startOnline(device || undefined)) ?? '') }}>
            <Mic size={14} /> Start listening (online)
          </button>
        ) : (
          <button className="btn danger wide" onClick={() => void stopListening()}><MicOff size={14} /> Stop listening</button>
        )}
        {err && <p className="err">{err}</p>}
        {listening !== 'off' && (
          <>
            <div className="l-meter" title="Microphone level"><div ref={bar} /></div>
            <div className="l-heard">{heard || (listening === 'starting' ? 'Connecting…' : 'Listening… say “turn to John chapter 3 verse 16”.')}</div>
          </>
        )}
        {autoBox}
        <TypedTest />
        <p className="muted small">Privacy: while this is on, the microphone sound leaves this computer for Deepgram. Switch to Offline for services that must stay private.</p>
      </div>
    )
  }
  if (!status.engine) {
    return (
      <div className="pop-body">
        <h4>Listen for scripture</h4>
        <p className="muted">The speech engine could not start on this computer.</p>
        <p className="err">{status.engineError}</p>
      </div>
    )
  }
  return (
    <div className="pop-body listen">
      <h4>Listen for scripture</h4>
      {modeBar}
      {autoBox}
      <p className="muted">Magnify listens to the preacher and, when it hears a verse reference or a quoted verse, puts it in the <b>Preview</b>. You press Go live to confirm. It works offline; nothing leaves this computer.</p>

      {!ready.length ? (
        <>
          <div className="l-models">
            {status.models.map((m) => (
              <label key={m.id} className={pick === m.id ? 'on' : ''}>
                <input type="radio" name="lm" checked={pick === m.id} onChange={() => setPick(m.id)} disabled={pct !== null} />
                <span><b>{m.name}</b> · {m.sizeMB} MB<small>{m.note}</small></span>
              </label>
            ))}
          </div>
          {pct !== null ? (
            <div className="l-progress"><i style={{ width: `${pct}%` }} /><span>Downloading… {pct}%</span></div>
          ) : (
            <button className="btn primary wide" onClick={download}><Download size={14} /> Download the speech model (one time)</button>
          )}
          {err && <p className="err">{err}</p>}
          <TypedTest />
        </>
      ) : (
        <>
          <label className="l-field">Microphone
            <select value={device} onChange={(e) => setDevice(e.target.value)} disabled={listening !== 'off'}>
              <option value="">Default microphone</option>
              {devices.map((d) => <option key={d.deviceId} value={d.deviceId}>{d.label || 'Audio input'}</option>)}
            </select>
          </label>
          {ready.length > 1 && (
            <label className="l-field">Model
              <select value={use} onChange={(e) => setPick(e.target.value as ListenModelId)} disabled={listening !== 'off'}>
                {ready.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
            </label>
          )}
          {listening === 'off' ? (
            <button className="btn primary wide" onClick={async () => setErr((await startListening(use!, device || undefined)) ?? '')}>
              <Mic size={14} /> Start listening
            </button>
          ) : (
            <button className="btn danger wide" onClick={() => void stopListening()}>
              <MicOff size={14} /> Stop listening
            </button>
          )}
          {err && <p className="err">{err}</p>}
          {listening !== 'off' && (
            <>
              <div className="l-meter" title="Microphone level"><div ref={bar} /></div>
              <div className="l-heard">{heard || (listening === 'starting' ? 'Starting…' : 'Listening… say “turn to John chapter 3 verse 16”.')}</div>
            </>
          )}
          {log.length > 0 && (
            <div className="l-log">
              <small>Recent matches</small>
              {log.map((l) => (
                <button key={l.at} onClick={() => void useApp.getState().suggestScripture({ ref: l.ref, confidence: 1, kind: l.kind, heard: l.heard })}>
                  <b>{formatRef(l.ref)}</b><span>{l.kind === 'quote' ? 'quoted' : 'said'}</span>
                </button>
              ))}
            </div>
          )}
          <TypedTest />
          <p className="muted small">Tip: for a USB mixer or audio interface, pick it as the microphone above.</p>
        </>
      )}
    </div>
  )
}

/** Type what was "said" to test matching without a microphone. */
function TypedTest() {
  const [t, setT] = useState('')
  const go = (): void => { if (t.trim()) { onHeard(t.trim(), true); setT('') } }
  return (
    <div className="row-btns tight">
      <input className="grow" value={t} placeholder='Test: "turn to Romans chapter eight verse twenty eight"' onChange={(e) => setT(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && go()} />
      <button className="btn sm" disabled={!t.trim()} onClick={go}>Say it</button>
    </div>
  )
}

export function ListenChip() {
  const listening = useApp((s) => s.listening)
  const on = listening === 'on'
  return (
    <Popover
      trigger={(open, toggle) => (
        <button className={`chip-btn ${on ? 'on' : ''} ${open ? 'open' : ''}`} onClick={toggle}>
          <Mic size={16} />
          <span className="chip-text"><b>Listen</b><small>{on ? 'Listening' : 'Off'}</small></span>
          <span className={`status-dot ${on ? 'live' : ''}`} />
        </button>
      )}
    >
      {() => <ListenPanel />}
    </Popover>
  )
}

/** Wraps the part of a line that the matcher used in a highlight so it is easy to see what was understood. */
function marked(text: string, key: string): React.ReactNode {
  const words = key.toLowerCase().replace(/[…]/g, '').split(/\s+/).filter((w) => w.length > 2)
  if (!words.length) return text
  const set = new Set(words.map((w) => w.replace(/[^a-z0-9']/g, '')))
  return text.split(/(\s+)/).map((p, i) => (set.has(p.toLowerCase().replace(/[^a-z0-9']/g, '')) && p.trim() ? <mark key={i}>{p}</mark> : p))
}

/** What the microphone has understood, as readable lines. Words that triggered a match are highlighted. */
export function TranscriptCard() {
  const listening = useApp((s) => s.listening)
  const lines = useApp((s) => s.transcript)
  const heardKey = useApp((s) => s.suggestion?.heard ?? '')
  const maybeAll = useApp((s) => s.maybe)
  const maybe = maybeAll.filter((m) => Date.now() - m.at < 45_000)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => { if (box.current) box.current.scrollTop = box.current.scrollHeight }, [lines])
  if (listening === 'off') return null
  return (
    <section className="card transcript">
      <header><Mic size={13} /> <b>What Magnify is hearing</b>
        <button className="x-btn" title="Clear" onClick={() => useApp.setState({ transcript: [] })}><X size={13} /></button>
      </header>
      {maybe.length > 0 && (
        <div className="tr-maybe">
          <small>Maybe</small>
          {maybe.map((m) => (
            <button key={formatRef(m.ref)} className="btn sm" title={`${m.pct}% match: show in Preview`} onClick={() => { void useApp.getState().suggestScripture({ ref: m.ref, confidence: m.pct / 100, kind: 'quote', bibleId: m.bibleId, heard: formatRef(m.ref) }); useApp.setState({ maybe: [] }) }}>{formatRef(m.ref)}</button>
          ))}
        </div>
      )}
      <div className="tr-lines" ref={box} aria-live="polite">
        {lines.length === 0 && <p className="tr-empty">{listening === 'starting' ? 'Starting…' : 'Waiting for speech…'}</p>}
        {lines.slice(-8).map((l) => <p key={l.id} className={l.final ? 'fin' : 'int'}>{l.final ? marked(l.text, heardKey) : l.text}</p>)}
      </div>
    </section>
  )
}

/** "Heard John 3:16: Go live / Dismiss". Shown above the monitors until you decide. */
export function SuggestionBar() {
  const sug = useApp((s) => s.suggestion)
  const item = useApp((s) => s.schedule.find((i) => i.id === s.suggestion?.itemId))
  if (!sug || !item) return null
  const a = useApp.getState
  const why =
    sug.kind === 'quote' ? 'Sounds like a quote' : sug.assumed ? 'Book not heard, assuming the same book' : 'Heard'
  const sc = item.scripture
  const verse = sc ? sc.verses.map((v) => v.text).join(' ') : ''
  return (
    <div className="suggest-bar" role="status">
      <Mic size={16} />
      <span className="sg-text">
        <small>{why}: “{sug.heard.length > 90 ? '…' + sug.heard.slice(-90) : sug.heard}”</small>
        <b>{sug.reference}{sc?.translation ? ` · ${sc.translation}` : ''} <em>{sug.pct ? `${sug.pct}% sure` : ''}</em></b>
        {verse && <span className="sg-verse">{verse}</span>}
      </span>
      {sug.alts?.length ? (
        <span className="sg-alts">
          <small>Or</small>
          {sug.alts.map((r) => (
            <button key={formatRef(r)} className="btn sm" onClick={() => void a().suggestScripture({ ref: r, confidence: 0.6, kind: 'quote', heard: sug.heard, alts: [] })}>{formatRef(r)}</button>
          ))}
        </span>
      ) : null}
      <select className="sg-bible" title="Show this verse in another translation" value={sc?.bibleId ?? ''} onChange={(e) => void a().setScriptureBible(sug.itemId, e.target.value)}>
        {!sc?.bibleId && <option value="">Translation</option>}
        {a().bibles.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
      </select>
      <span className="sg-step">
        <button className="btn sm" title="Previous verse" onClick={() => void a().stepVerse(sug.itemId, -1)}>‹ Verse</button>
        <button className="btn sm" title="Next verse" onClick={() => void a().stepVerse(sug.itemId, 1)}>Verse ›</button>
      </span>
      <button className="btn go-btn" onClick={() => a().goLive(sug.itemId, 0)}><Check size={14} /> Go live <kbd>Enter</kbd></button>
      <button className="x-btn" title="Dismiss this suggestion" onClick={() => a().dismissSuggestion()}><X size={15} /></button>
    </div>
  )
}
