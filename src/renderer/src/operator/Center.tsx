import { MOD } from '../platform'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ChevronLeft, ChevronRight, Eraser, Eye, EyeOff, Megaphone, Palette, Play, Plus, Sun, Timer, X
} from 'lucide-react'
import { DEFAULT_AUDIENCE } from '@shared/types'
import { useApp, useLook } from '../store'
import { useLiveState } from '../hooks'
import { Thumb } from '../canvas/Canvas'
import { sectionColor } from './colors'
import { VideoBar } from './VideoBar'
import { SuggestionBar, TranscriptCard } from './Listen'

// ───────────── Preview + Live monitors ─────────────

function Monitors() {
  const live = useLiveState()
  const selectedId = useApp((s) => s.selectedId)
  const previewIndex = useApp((s) => s.previewIndex)
  const schedule = useApp((s) => s.schedule)
  const songs = useApp((s) => s.songs)
  const look = useLook(selectedId)
  const slide = useMemo(
    () => useApp.getState().slidesFor(selectedId ?? '')[previewIndex] ?? null,
    [selectedId, previewIndex, schedule, songs]
  )
  const outputs = useApp((s) => s.outputs)
  const previewOn = useApp((s) => s.previewOn)
  const aud = { ...DEFAULT_AUDIENCE, ...(live?.audience ?? {}) }
  const blanked = live && live.mode !== 'show'
  const tag = live?.mode === 'black' ? 'BLACK' : live?.mode === 'clear' ? 'CLEARED' : live?.mode === 'logo' ? 'LOGO' : ''

  return (
    <div className="monitors">
      <section className="card monitor-card preview">
        <div className="card-head">
          <span className="dot amber" />
          <h3>Preview</h3>
          <span className="sub">{previewOn ? (slide?.label ?? 'Nothing selected') : 'Hidden'}</span>
          <button
            aria-label={previewOn ? 'Preview on' : 'Preview off'}
            className={`icon-toggle ${previewOn ? '' : 'off'}`}
            title={previewOn ? 'Preview is on. Click to hide the preview picture (Go live still works)' : 'Preview is hidden. Click to show it'}
            onClick={() => useApp.getState().setPreviewOn(!previewOn)}
          >
            {previewOn ? <Eye size={15} /> : <EyeOff size={15} />}
          </button>
          <button
            className="btn go-btn"
            disabled={!slide}
            onClick={() => selectedId && useApp.getState().goLive(selectedId, previewIndex)}
            title="Send to the screen (Enter)"
          >
            <Play size={14} fill="currentColor" /> Go live <kbd>Enter</kbd>
          </button>
        </div>
        <div className="screen">
          {previewOn ? (
            <Thumb slide={slide} mode="show" theme={look.theme} background={look.background} />
          ) : (
            <div className="preview-off"><EyeOff size={22} /><span>Preview hidden</span></div>
          )}
        </div>
      </section>

      <section className={`card monitor-card livecard ${blanked ? 'blanked' : 'onair'}`}>
        <div className="card-head">
          <span className="dot green pulse" />
          <h3>Live</h3>
          <span className="sub">{live?.slide?.label ?? 'Nothing on screen'}</span>
          {!outputs.output && <span className="warn-pill">Output off</span>}
          {tag && <span className="mode-pill">{tag}</span>}
        </div>
        <div className="screen">
          {live && (
            <Thumb
              slide={live.slide}
              mode={live.mode}
              theme={live.theme}
              background={live.background}
              transitionMs={live.transitionMs}
              alert={aud.showAlert ? live.alert : null}
              timer={aud.showTimer ? live.timer : null}
              video={live.video}
              logoBg={live.logo ?? null}
              monitor
              animate
            />
          )}
        </div>
      </section>
    </div>
  )
}

// ───────────── Transport ─────────────

function TimerChip() {
  const timer = useApp((s) => s.timer)
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    if (!timer) return
    const t = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(t)
  }, [timer])
  if (!timer) return null
  const s = Math.max(0, Math.ceil((timer.endsAt - now) / 1000))
  return (
    <span className="active-chip">
      <Timer size={13} /> {String(Math.floor(s / 60)).padStart(2, '0')}:{String(s % 60).padStart(2, '0')}
      <button onClick={() => useApp.getState().stopTimer()} title="Stop timer"><X size={12} /></button>
    </span>
  )
}

function Transport() {
  const mode = useApp((s) => s.mode)
  const alert = useApp((s) => s.alert)
  const transitionMs = useApp((s) => s.transitionMs)
  const a = useApp.getState
  const seg = ({ m, icon, label, k }: { m: 'clear' | 'black' | 'logo'; icon: React.ReactNode; label: string; k: string }) => (
    // (a plain function, not a component, so the buttons are not rebuilt on every change)
    <button className={mode === m ? 'active' : ''} onClick={() => a().toggleMode(m)} title={`${label} (${k})`}>
      {icon} {label} <kbd>{k}</kbd>
    </button>
  )
  return (
    <section className="card transport">
      <div className="t-group">
        <button className="btn tbtn" onClick={() => a().prev()} title="Previous (←)">
          <ChevronLeft size={18} /> Prev
        </button>
        <button className="btn tbtn next" onClick={() => a().next()} title="Next (Space or →)">
          Next <ChevronRight size={18} />
        </button>
      </div>
      <div className="seg big">
        {seg({ m: 'clear', icon: <Eraser size={15} />, label: 'Clear', k: 'C' })}
        {seg({ m: 'black', icon: <EyeOff size={15} />, label: 'Black', k: 'B' })}
        {seg({ m: 'logo', icon: <Sun size={15} />, label: 'Logo', k: 'L' })}
      </div>
      <div className="t-group grow">
        {alert && (
          <span className="active-chip alert">
            <Megaphone size={13} /> Alert showing
            <button onClick={() => a().hideAlert()} title="Hide alert"><X size={12} /></button>
          </span>
        )}
        <TimerChip />
      </div>
      <label className="inline-select">
        Transition
        <select value={transitionMs} onChange={(e) => a().setTransition(Number(e.target.value))}>
          <option value={0}>Cut</option>
          <option value={250}>Fast</option>
          <option value={450}>Fade</option>
          <option value={900}>Slow</option>
        </select>
      </label>
    </section>
  )
}

// ───────────── Slide grid ─────────────

const REFLOW = [
  { n: 0, label: 'Section' },
  { n: 1, label: '1 line' },
  { n: 2, label: '2 lines' },
  { n: 4, label: '4 lines' }
]

function Grid() {
  const selectedId = useApp((s) => s.selectedId)
  const item = useApp((s) => s.schedule.find((i) => i.id === s.selectedId))
  const songs = useApp((s) => s.songs)
  const live = useApp((s) => s.live)
  const mode = useApp((s) => s.mode)
  const preview = useApp((s) => s.previewIndex)
  const gridSize = useApp((s) => s.gridSize)
  const look = useLook(selectedId)
  const slides = useMemo(
    () => useApp.getState().slidesFor(selectedId ?? ''),
    [selectedId, item, songs]
  )
  const grid = useRef<HTMLDivElement>(null)
  useEffect(() => {
    grid.current?.querySelector('.slide.preview')?.scrollIntoView({ block: 'nearest' })
  }, [preview, selectedId])
  const a = useApp.getState

  if (!item) {
    return (
      <section className="card gridcard">
        <div className="quickstart">
          <h2>Ready when you are</h2>
          <ol>
            <li><span>1</span> Press <kbd>{MOD} K</kbd> and type a song or a verse like <b>john 3:16</b></li>
            <li><span>2</span> Use <b>Output</b> (top right) to choose the projector, then start it</li>
            <li><span>3</span> Double-click a slide, or press <kbd>Space</kbd>, to go live</li>
          </ol>
        </div>
      </section>
    )
  }

  return (
    <section className="card gridcard">
      <div className="card-head wrap">
        <h3 className="grid-title">{item.title}</h3>
        <span className="type-chip">{item.type}</span>
        {item.type === 'song' && (
          <>
            <div className="seg" title="Auto-reflow: re-split lyrics instantly">
              {REFLOW.map((r) => (
                <button key={r.n} className={item.linesPerSlide === r.n ? 'active' : ''} onClick={() => a().setLinesPerSlide(item.id, r.n)}>
                  {r.label}
                </button>
              ))}
            </div>
            <button className="btn sm" onClick={() => a().setUi({ editingSong: item.songId! })}>Edit lyrics</button>
          </>
        )}
        <button className="look-pill" onClick={() => a().setUi({ page: 'themes' })} title="Change the look">
          <Palette size={13} /> {look.theme.name} · {look.background.name}
        </button>
        <span className="spacer" />
        <label className="size-slider" title="Thumbnail size">
          <input type="range" min={150} max={380} step={10} value={gridSize}
            onChange={(e) => a().setUi({ gridSize: Number(e.target.value) })} />
        </label>
      </div>
      {item.type === 'scripture' && item.scripture && (
        <div className="verse-step" role="group" aria-label="Move through the verses">
          <button className="btn" onClick={() => void a().stepVerse(item.id, -1)} title="Previous verse ( [ )"><ChevronLeft size={15} /> Previous verse</button>
          <b>{item.scripture.reference}</b>
          <button className="btn primary" onClick={() => void a().stepVerse(item.id, 1)} title="Next verse ( ] )">Next verse <ChevronRight size={15} /></button>
          <select className="sg-bible" title="Show these verses in another translation" value={item.scripture.bibleId ?? ''} onChange={(e) => void a().setScriptureBible(item.id, e.target.value)}>
            {!item.scripture.bibleId && <option value="">Translation</option>}
            {useApp.getState().bibles.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
          <button className="btn" onClick={() => void a().extendVerse(item.id)} title="Show one more verse together with these"><Plus size={14} /> Add next verse</button>
        </div>
      )}
      <div className="item-set">
        <label>Planned <input type="number" min={0} max={240} value={item.minutes ?? ''} placeholder="–" onChange={(e) => a().setItemMinutes(item.id, +e.target.value)} /> min</label>
        {item.type === 'media' && !item.bgId?.startsWith('live:') && !useApp.getState().media.some((m) => m.kind === 'live' && `media:${m.id}` === item.bgId) && (
          <label>
            When it ends
            <select value={item.afterVideo ?? 'videos'} onChange={(e) => a().setAfterVideo(item.id, e.target.value as 'videos' | 'next' | 'hold')}>
              <option value="videos">Play the next video</option>
              <option value="next">Go to the next item</option>
              <option value="hold">Stay on the last frame</option>
            </select>
          </label>
        )}
        {item.type !== 'media' && <label title="Cycle through this item's slides by itself, for announcements or a pre-service loop">
          Auto-advance <input type="number" min={0} max={120} value={item.loopSeconds ?? ''} placeholder="off" onChange={(e) => a().setItemLoop(item.id, +e.target.value)} /> sec
        </label>}
      </div>
      <div className="grid" ref={grid} style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${gridSize}px, 1fr))` }}>
        {slides.map((s, i) => {
          const isLive = live?.itemId === item.id && live.index === i
          const color = sectionColor(s.label, s.kind)
          return (
            <div
              key={s.id}
              className={`slide ${isLive ? (mode === 'show' ? 'live' : 'live dim') : ''} ${i === preview ? 'preview' : ''}`}
              style={{ ['--sec' as string]: color }}
              onClick={() => a().setPreviewIndex(i)}
              onDoubleClick={() => a().goLive(item.id, i)}
            >
              <div className="thumb">
                <Thumb slide={s} mode="show" theme={look.theme} background={look.background} />
                <span className="num">{i + 1}</span>
                {isLive && <span className="live-tag">LIVE</span>}
              </div>
              <div className="slide-label">
                <i className="sec-dot" />
                <span>{s.label}</span>
              </div>
            </div>
          )
        })}
        {!slides.length && <div className="empty">This item has no slides.</div>}
      </div>
    </section>
  )
}

export function Center() {
  return (
    <div className="center">
      <SuggestionBar />
      <TranscriptCard />
      <Monitors />
      <Transport />
      <VideoBar />
      <Grid />
    </div>
  )
}
