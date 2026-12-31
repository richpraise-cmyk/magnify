import { hasTokens, resolveTokens } from '@shared/tokens'
import { Logo, useBrand } from '../brand/Logo'
import { brandOf } from '@shared/brands'
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode
} from 'react'
import type { Background, LiveSource, OutputMode, ShadowStyle, Slide, Theme, TimerState, VideoControl } from '@shared/types'
import { DEFAULT_VIDEO, videoPos } from '@shared/types'
import { fmtClock } from '@shared/time'
import { cachedPoster, videoBus, videoPoster } from '../videoBus'

// EVERYTHING the audience sees is drawn by this one component, on a fixed 1920×1080 canvas
// that is scaled to fit. The thumbnails, the monitors and the real projector all use it,
// so "what you see in preview" is exactly "what the audience sees".

export const W = 1920
export const H = 1080

/** Scales a 1920×1080 child to fill its parent (letterboxed, keeps 16:9). */
export function ScaleBox({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0.2)
  useLayoutEffect(() => {
    const el = ref.current!
    const update = () => setScale(Math.min(el.clientWidth / W, el.clientHeight / H))
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return (
    <div ref={ref} className="scalebox">
      <div
        className="scalebox-inner"
        style={{ width: W, height: H, transform: `translate(-50%, -50%) scale(${scale})` }}
      >
        {children}
      </div>
    </div>
  )
}

const SHADOWS: Record<ShadowStyle, string> = {
  none: 'none',
  soft: '0 4px 28px rgba(0,0,0,.55)',
  strong: '0 2px 3px rgba(0,0,0,.9), 0 8px 36px rgba(0,0,0,.85)',
  outline:
    '-2px -2px 0 #000, 2px -2px 0 #000, -2px 2px 0 #000, 2px 2px 0 #000, 0 4px 24px rgba(0,0,0,.6)'
}

/** Text that automatically picks the biggest font size that still fits its box. */
export function FitText({
  lines: rawLines,
  theme,
  reference
}: {
  lines: string[]
  theme: Theme
  reference?: string
}) {
  const box = useRef<HTMLDivElement>(null)
  const text = useRef<HTMLDivElement>(null)
  const live = hasTokens(rawLines)
  const tick = useNow(live ? 1000 : 0)
  const lines = live ? resolveTokens(rawLines, tick) : rawLines
  const sig = `${lines.join('\n')}|${reference ?? ''}|${theme.font}|${theme.weight}|${theme.italic}|${theme.maxFontPx}|${theme.lineHeight}|${theme.letterSpacing}|${theme.padX}|${theme.padY}|${theme.bar}|${theme.uppercase}|${theme.refPlace}|${theme.refScale}`

  useLayoutEffect(() => {
    const outer = box.current!
    const inner = text.current!
    const cs = getComputedStyle(outer)
    const availH = outer.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom)
    const availW = outer.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)
    let lo = 28
    let hi = theme.maxFontPx
    // Binary search: ~7 quick measurements, finished before the browser paints.
    // (offsetHeight ignores the scale transform, so this works at any preview size.)
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2)
      inner.style.fontSize = `${mid}px`
      const fits = inner.offsetHeight <= availH && inner.scrollWidth <= availW
      if (fits) lo = mid
      else hi = mid - 1
    }
    inner.style.fontSize = `${lo}px`
    // Fonts load asynchronously the very first time; re-measure once they are ready.
    let cancelled = false
    document.fonts?.ready.then(() => {
      if (cancelled) return
      let l = 28
      let h = theme.maxFontPx
      while (l < h) {
        const mid = Math.ceil((l + h) / 2)
        inner.style.fontSize = `${mid}px`
        if (inner.offsetHeight <= availH && inner.scrollWidth <= availW) l = mid
        else h = mid - 1
      }
      inner.style.fontSize = `${l}px`
    })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig])

  const justify = theme.vAlign === 'top' ? 'flex-start' : theme.vAlign === 'bottom' ? 'flex-end' : 'center'
  const refPlace = theme.refPlace ?? 'attached'
  const refScale = (theme.refScale ?? 100) / 100
  const pinned = !!reference && refPlace !== 'attached'
  const reserve = pinned ? Math.round(120 * refScale) : 0 // keep the text clear of a pinned reference
  const refStyle: CSSProperties = {
    color: theme.color,
    fontFamily: theme.font,
    fontWeight: 600,
    textShadow: SHADOWS[theme.shadow],
    textAlign: theme.refAlign ?? theme.align
  }
  return (
    <div
      ref={box}
      className="fit-box"
      style={{
        padding: `${theme.padY + (pinned && refPlace === 'top' ? reserve : 0)}px ${theme.padX}px ${theme.padY + (pinned && refPlace === 'bottom' ? reserve : 0)}px`,
        justifyContent: justify,
        textAlign: theme.align
      }}
    >
      {pinned && (
        <div
          className="fit-ref-pinned"
          style={{ ...refStyle, [refPlace]: Math.max(24, theme.padY * 0.6), left: theme.padX, right: theme.padX, fontSize: `${Math.round(46 * refScale)}px` }}
        >
          {reference}
        </div>
      )}
      <div
        ref={text}
        className={theme.bar ? 'fit-text with-bar' : 'fit-text'}
        style={{
          color: theme.color,
          fontFamily: theme.font,
          fontWeight: theme.weight,
          fontStyle: theme.italic ? 'italic' : 'normal',
          textShadow: SHADOWS[theme.shadow],
          textTransform: theme.uppercase ? 'uppercase' : undefined,
          letterSpacing: `${theme.letterSpacing}em`,
          lineHeight: theme.lineHeight,
          alignSelf: theme.bar ? (theme.align === 'right' ? 'flex-end' : theme.align === 'center' ? 'center' : 'flex-start') : undefined,
          transform: theme.offsetX || theme.offsetY ? `translate(${theme.offsetX ?? 0}px, ${theme.offsetY ?? 0}px)` : undefined
        }}
      >
        {lines.map((l, i) => (
          <div key={i}>{l || '\u00a0'}</div>
        ))}
        {reference && !pinned && (
          <div className="fit-ref" style={{ fontSize: `${0.5 * refScale}em`, textAlign: theme.refAlign ?? theme.align }}>{reference}</div>
        )}
      </div>
    </div>
  )
}

type Phase = 'enter' | 'on' | 'leave'
interface Layer<T> {
  key: string
  value: T
  phase: Phase
}

/** Keeps the previous value on screen while the new one fades in (a true crossfade). */
function useLayers<T>(key: string, value: T, ms: number): Layer<T>[] {
  const [layers, setLayers] = useState<Layer<T>[]>([{ key, value, phase: 'on' }])
  useEffect(() => {
    setLayers((prev) =>
      prev[prev.length - 1]?.key === key
        ? prev
        : [
            ...prev.map((l) => ({ ...l, phase: 'leave' as Phase })),
            { key, value, phase: (ms === 0 ? 'on' : 'enter') as Phase }
          ]
    )
    // Timers (not animation frames) drive the fade, so it still completes when the window is hidden or covered.
    const start = setTimeout(() => setLayers((prev) => prev.map((l) => (l.key === key ? { ...l, phase: 'on' } : l))), 40)
    // Safety net: whatever happens, the newest layer ends up fully visible and old ones are removed.
    const done = setTimeout(
      () => setLayers((prev) => prev.filter((l) => l.key === key).map((l) => ({ ...l, phase: 'on' as Phase }))),
      ms * 1.4 + 120
    )
    return () => {
      clearTimeout(start)
      clearTimeout(done)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return layers
}

function useNow(intervalMs: number): number {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    if (!intervalMs) return
    const t = setInterval(() => setNow(Date.now()), intervalMs)
    return () => clearInterval(t)
  }, [intervalMs])
  return now
}

function textLayerStyle(phase: Phase, theme: Theme, ms: number, visible: boolean): CSSProperties {
  const d = theme.anim === 'none' ? 0 : ms
  let transform = 'none'
  if (phase === 'enter') transform = theme.anim === 'rise' ? 'translateY(34px)' : theme.anim === 'zoom' ? 'scale(.92)' : 'none'
  if (phase === 'leave') transform = theme.anim === 'rise' ? 'translateY(-22px)' : theme.anim === 'zoom' ? 'scale(1.05)' : 'none'
  return {
    opacity: phase === 'on' && visible ? 1 : 0,
    transform,
    transition: `opacity ${d}ms ease, transform ${Math.round(d * 1.5)}ms cubic-bezier(.2,.7,.2,1)`
  }
}

const fmt = fmtClock

/** A video background that obeys the operator's play / pause / seek / sound controls. */
function BgVideo({ url, control, monitor }: { url: string; control: VideoControl; monitor: boolean }) {
  const ref = useRef<HTMLVideoElement>(null)
  const c = control
  const cRef = useRef(c)
  cRef.current = c

  const sync = (hard: boolean): void => {
    const v = ref.current
    if (!v) return
    const k = cRef.current
    v.loop = k.loop
    v.muted = monitor || k.muted
    v.volume = Math.max(0, Math.min(1, k.volume))
    const dur = isFinite(v.duration) ? v.duration : 0
    if (v.readyState >= 1) {
      const want = videoPos(k, dur)
      let diff = Math.abs(v.currentTime - want)
      if (dur && k.loop) diff = Math.min(diff, dur - diff)
      if (hard || diff > 0.8) v.currentTime = want
    }
    if (k.playing) void v.play().catch(() => undefined)
    else v.pause()
  }

  // Every operator action (rev) re-syncs; the rest of the time a light check fixes any drift.
  useEffect(() => sync(true), [c.rev, c.loop, c.muted, c.volume, c.playing]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const t = setInterval(() => sync(false), 2000)
    return () => clearInterval(t)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const v = ref.current
    if (!monitor || !v) return
    videoBus.el = v
    return () => {
      if (videoBus.el === v) videoBus.el = null
    }
  }, [monitor, url])

  return (
    <video
      ref={ref}
      className="bg-media"
      src={url}
      playsInline
      preload="auto"
      loop={c.loop}
      muted
      onLoadedMetadata={() => sync(true)}
      onEnded={() => monitor && window.dispatchEvent(new Event('lumina-video-ended'))}
    />
  )
}

/** Open a live source in this window and return a status plus the stream/URL to show. */
async function openLive(src: LiveSource): Promise<MediaStream | string> {
  if (src.type === 'stream') return src.url ?? ''
  const md = navigator.mediaDevices
  if (src.type === 'camera') {
    return md.getUserMedia({
      video: { ...(src.deviceId ? { deviceId: { exact: src.deviceId } } : {}), width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30 } },
      audio: src.audio ? { ...(src.audioDeviceId ? { deviceId: { exact: src.audioDeviceId } } : {}), echoCancellation: false, noiseSuppression: false, autoGainControl: false } : false
    })
  }
  // screen or window (Electron): chromeMediaSource 'desktop'
  return md.getUserMedia({
    audio: false,
    video: { mandatory: { chromeMediaSource: 'desktop', chromeMediaSourceId: src.sourceId, maxWidth: 1920, maxHeight: 1080, maxFrameRate: 30 } }
  } as unknown as MediaStreamConstraints)
}

/** A live feed as a background or full-screen picture. Each window opens its own copy of the feed. */
function BgLive({ source, muted, monitor }: { source: LiveSource; muted: boolean; monitor: boolean }) {
  const ref = useRef<HTMLVideoElement>(null)
  const [state, setState] = useState<'wait' | 'ok' | 'fail'>('wait')
  const key = JSON.stringify(source)
  useEffect(() => {
    let dead = false
    let stream: MediaStream | null = null
    let hls: { destroy(): void } | null = null
    let retry: ReturnType<typeof setTimeout> | undefined
    const v = ref.current
    const start = async (): Promise<void> => {
      if (dead || !v) return
      try {
        const r = await openLive(source)
        if (dead) { if (typeof r !== 'string') r.getTracks().forEach((t) => t.stop()); return }
        if (typeof r !== 'string') {
          stream = r
          v.srcObject = r
          r.getVideoTracks()[0]?.addEventListener('ended', () => { setState('fail'); retry = setTimeout(start, 3000) })
        } else if (/\.m3u8(\?|$)/i.test(r)) {
          const { default: Hls } = await import('hls.js')
          if (v.canPlayType('application/vnd.apple.mpegurl')) v.src = r
          else if (Hls.isSupported()) {
            const h = new Hls({ lowLatencyMode: true, liveSyncDurationCount: 2, maxBufferLength: 8 })
            hls = h
            h.loadSource(r)
            h.attachMedia(v)
            h.on(Hls.Events.ERROR, (_e, d) => { if (d.fatal) { h.destroy(); hls = null; setState('fail'); retry = setTimeout(start, 3000) } })
          }
        } else v.src = r
        await v.play().catch(() => undefined)
        setState('ok')
      } catch {
        setState('fail')
        retry = setTimeout(start, 3000)
      }
    }
    setState('wait')
    void start()
    return () => {
      dead = true
      clearTimeout(retry)
      hls?.destroy()
      stream?.getTracks().forEach((t) => t.stop())
      if (v) { v.srcObject = null; v.removeAttribute('src') }
    }
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <video ref={ref} className="bg-media" style={source.mirror ? { transform: 'scaleX(-1)' } : undefined} playsInline autoPlay muted={muted || monitor || !source.audio} onPlaying={() => setState('ok')} onError={() => setState('fail')} />
      {state !== 'ok' && <div className="live-wait">{state === 'fail' ? 'Waiting for the live feed…' : 'Connecting…'}</div>}
    </>
  )
}

/** A still tile standing in for a live feed (thumbnails never open cameras). */
function LiveTile({ name }: { name?: string }) {
  return <div className="bg-media live-tile"><span>● LIVE</span><b>{name}</b></div>
}

/** Pictures show whole by default (portrait photos are no longer cropped); a blurred copy fills the sides. */
function BgImage({ url, fit }: { url: string; fit?: 'fit' | 'fill' }) {
  if (fit === 'fill') return <img className="bg-media" src={url} alt="" />
  return (
    <>
      <img className="bg-media bg-blur" src={url} alt="" />
      <img className="bg-media bg-contain" src={url} alt="" />
    </>
  )
}

/** The custom Logo screen: any picture or video, shown whole. */
function LogoMedia({ bg, active, animate }: { bg: Background; active: boolean; animate: boolean }) {
  if (bg.kind === 'live' && bg.source) return active && animate ? <BgLive source={bg.source} muted monitor={false} /> : <LiveTile name={bg.name} />
  if (bg.kind === 'video') {
    return active && animate ? <BgVideo url={bg.url ?? ''} control={{ ...DEFAULT_VIDEO, muted: true, loop: true }} monitor={false} /> : <BgPoster url={bg.url ?? ''} />
  }
  return <BgImage url={bg.url ?? ''} fit={bg.fit} />
}

/** A still picture of the first moments of a video, for tiles and previews. */
function BgPoster({ url }: { url: string }) {
  const [src, setSrc] = useState<string | null | undefined>(() => cachedPoster(url))
  useEffect(() => {
    let live = true
    if (src === undefined) void videoPoster(url).then((r) => live && setSrc(r))
    return () => { live = false }
  }, [url, src])
  return src ? <img className="bg-media" src={src} alt="" /> : null
}

export interface CanvasProps {
  slide: Slide | null
  mode: OutputMode
  theme: Theme
  background: Background
  transitionMs: number
  alert?: string | null
  timer?: TimerState | null
  /** false = still preview (no video playback or CSS animation) */
  animate?: boolean
  video?: VideoControl
  /** custom Logo screen picture/video; null = brand logo */
  logoBg?: Background | null
  /** true for the operator's Live monitor: its video drives the control bar and is always silent */
  monitor?: boolean
}

export function Canvas({
  slide,
  mode,
  theme,
  background,
  transitionMs,
  alert = null,
  timer = null,
  animate = true,
  video = DEFAULT_VIDEO,
  logoBg = null,
  monitor = false
}: CanvasProps) {
  const brandName = 'Magnify'
  const fade: CSSProperties = { transition: `opacity ${transitionMs}ms ease` }

  const bgLayers = useLayers(background.id, background, transitionMs)
  const themeSig = JSON.stringify(theme)
  const slideKey = slide ? `${slide.id}|${slide.lines.join('/')}|${slide.reference ?? ''}|${themeSig}` : 'none'
  const textLayers = useLayers(slideKey, { slide, theme }, transitionMs)

  // Overlays remember their last content so they can animate out gracefully.
  const [lastAlert, setLastAlert] = useState('')
  useEffect(() => {
    if (alert) setLastAlert(alert)
  }, [alert])
  const [lastTimer, setLastTimer] = useState<TimerState | null>(null)
  useEffect(() => {
    if (timer) setLastTimer(timer)
  }, [timer])
  const now = useNow(timer ? 250 : 0)
  const shownTimer = timer ?? lastTimer
  const remaining = shownTimer ? Math.max(0, Math.ceil((shownTimer.endsAt - now) / 1000)) : 0

  return (
    <div className={`canvas ${animate ? '' : 'static'}`} style={{ width: W, height: H }}>
      {bgLayers.map((l) => (
        <div
          key={l.key}
          className={`canvas-layer bg ${l.value.className ?? ''}`}
          style={{
            background: l.value.kind === 'css' ? l.value.css : '#000',
            opacity: l.phase === 'on' ? 1 : 0,
            ...fade
          }}
        >
          {l.value.kind === 'image' && <BgImage url={l.value.url ?? ''} fit={l.value.fit} />}
          {l.value.kind === 'video' &&
            (animate ? <BgVideo url={l.value.url ?? ''} control={video} monitor={monitor} /> : <BgPoster url={l.value.url ?? ''} />)}
          {l.value.kind === 'live' && l.value.source &&
            (animate ? <BgLive source={l.value.source} muted={video.muted} monitor={monitor} /> : <LiveTile name={l.value.name} />)}
          {l.value.kind !== 'css' && <div className="bg-scrim" />}
        </div>
      ))}
      <div className="canvas-layer vignette" />

      {/* Text is hidden for "clear", "black" and "logo" but the background stays. */}
      {textLayers.map((l) =>
        l.value.slide ? (
          <div
            key={l.key}
            className="canvas-layer"
            style={textLayerStyle(l.phase, l.value.theme, transitionMs, mode === 'show' && !(video.hideText && (background.kind === 'video' || background.kind === 'live')))}
          >
            <FitText
              lines={l.value.slide.lines}
              theme={l.value.theme}
              reference={l.value.slide.reference}
            />
          </div>
        ) : null
      )}

      <div className="canvas-layer logo-layer" style={{ opacity: mode === 'logo' ? 1 : 0, ...fade }}>
        {logoBg ? (
          <div className="logo-custom"><LogoMedia bg={logoBg} active={mode === 'logo'} animate={animate} /></div>
        ) : (
          <div className="logo-mark">
            <Logo size={220} />
            <div className="logo-text">{brandName.toUpperCase()}</div>
          </div>
        )}
      </div>

      <div className={`canvas-alert ${alert ? 'show' : ''}`}>
        <span className="alert-pulse" />
        {lastAlert}
      </div>

      <div className={`canvas-timer ${timer ? 'show' : ''} ${timer && remaining === 0 ? 'done' : ''}`}>
        {shownTimer?.label && <div className="timer-label">{shownTimer.label}</div>}
        <div className="timer-time">{fmt(remaining)}</div>
      </div>

      <div
        className="canvas-layer"
        style={{ background: '#000', opacity: mode === 'black' ? 1 : 0, transition: 'opacity 250ms ease' }}
      />
    </div>
  )
}

/** A small preview (used in thumbnails and monitors). Still by default. */
export function Thumb(props: Omit<CanvasProps, 'transitionMs'> & { transitionMs?: number }) {
  return (
    <ScaleBox>
      <Canvas {...props} transitionMs={props.transitionMs ?? 0} animate={props.animate ?? false} />
    </ScaleBox>
  )
}
