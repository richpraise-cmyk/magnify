import { useEffect, useRef, useState } from 'react'
import { Radio, Eye, EyeOff, Film, Pause, Play, Repeat, RotateCcw, SkipBack, SkipForward, Volume2, VolumeX } from 'lucide-react'
import { useApp } from '../store'
import { useLiveState } from '../hooks'
import { videoBus } from '../videoBus'

const clock = (s: number): string => {
  if (!isFinite(s) || s < 0) s = 0
  const m = Math.floor(s / 60)
  const r = Math.floor(s % 60)
  return `${m}:${String(r).padStart(2, '0')}`
}

/** Play / pause / timeline / sound for the video that is on the screen. Shown only while a video is the background. */
export function VideoBar() {
  const live = useLiveState()
  const v = useApp((s) => s.video)
  const [t, setT] = useState(0)
  const [d, setD] = useState(0)
  const [drag, setDrag] = useState<number | null>(null)
  const lastSeek = useRef(0)
  const isVideo = live?.background?.kind === 'video'
  const a = useApp.getState

  useEffect(() => {
    if (!isVideo) return
    const id = setInterval(() => {
      const el = videoBus.el
      if (!el) return
      setT(el.currentTime)
      setD(isFinite(el.duration) ? el.duration : 0)
    }, 200)
    return () => clearInterval(id)
  }, [isVideo, live?.background?.id])

  if (live?.background?.kind === 'live') {
    const src = live.background.source
    return (
      <section className="card videobar">
        <div className="vb-title"><Radio size={14} /> <b>{live.background.name}</b> <span className="muted">live feed</span></div>
        <div className="vb-row">
          {src?.audio !== false && (
            <button className={`vb-btn ${v.muted ? '' : 'on'}`} title={v.muted ? 'Sound is off on the screen' : 'Sound is on'} onClick={() => a().videoDo({ muted: !v.muted })}>
              {v.muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
            </button>
          )}
          <button className={`vb-btn ${v.hideText ? 'on' : ''}`} title={v.hideText ? 'Text hidden: feed only' : 'Text shows over the feed'} onClick={() => a().videoDo({ hideText: !v.hideText })}>
            {v.hideText ? <EyeOff size={15} /> : <Eye size={15} />}
          </button>
        </div>
      </section>
    )
  }
  if (!isVideo) return null
  const shown = drag ?? t
  const seekTo = (x: number): void => {
    a().videoDo({ seek: Math.max(0, Math.min(d || x, x)) })
    setDrag(null)
  }
  return (
    <section className="card videobar">
      <div className="vb-title"><Film size={14} /> <b>{live?.background?.name ?? 'Video'}</b></div>
      <div className="vb-row">
        <button className="vb-btn" title="Back 10 seconds" onClick={() => seekTo(t - 10)}><SkipBack size={15} /></button>
        <button className="vb-btn play" title={v.playing ? 'Pause' : 'Play'} onClick={() => a().videoDo({ playing: !v.playing })}>
          {v.playing ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}
        </button>
        <button className="vb-btn" title="Forward 10 seconds" onClick={() => seekTo(t + 10)}><SkipForward size={15} /></button>
        <button className="vb-btn" title="Restart" onClick={() => seekTo(0)}><RotateCcw size={15} /></button>
        <span className="vb-time">{clock(shown)}</span>
        <input
          className="vb-seek"
          type="range"
          min={0}
          max={d || 1}
          step={0.1}
          value={Math.min(shown, d || 1)}
          disabled={!d}
          onChange={(e) => {
            // the picture follows the slider while you drag (a few times a second), then settles on release
            const x = +e.target.value
            setDrag(x)
            if (Date.now() - lastSeek.current > 150) {
              lastSeek.current = Date.now()
              a().videoDo({ seek: x })
            }
          }}
          onPointerUp={(e) => seekTo(+(e.target as HTMLInputElement).value)}
          onKeyUp={(e) => seekTo(+(e.target as HTMLInputElement).value)}
          style={{ ['--p' as string]: `${d ? (shown / d) * 100 : 0}%` }}
        />
        <span className="vb-time dim">{clock(d)}</span>
        <button className={`vb-btn ${v.muted ? '' : 'on'}`} title={v.muted ? 'Sound is off on the screen' : 'Sound is on'} onClick={() => a().videoDo({ muted: !v.muted })}>
          {v.muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
        </button>
        <input className="vb-vol" type="range" min={0} max={1} step={0.05} value={v.volume} title="Volume" onChange={(e) => a().videoDo({ volume: +e.target.value })} />
        <button className={`vb-btn ${v.loop ? 'on' : ''}`} title="Repeat" onClick={() => a().videoDo({ loop: !v.loop })}><Repeat size={15} /></button>
        <button className={`vb-btn ${v.hideText ? 'on' : ''}`} title={v.hideText ? 'Text hidden: video only' : 'Text shows over the video'} onClick={() => a().videoDo({ hideText: !v.hideText })}>
          {v.hideText ? <EyeOff size={15} /> : <Eye size={15} />}
        </button>
      </div>
    </section>
  )
}
