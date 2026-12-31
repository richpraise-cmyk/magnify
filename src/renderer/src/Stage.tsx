import { useEffect, useRef, useState } from 'react'
import type { LiveState, Slide, Theme } from '@shared/types'
import { fmtClock } from '@shared/time'
import { DEFAULT_STAGE } from '@shared/types'
import { BUILTIN_THEMES } from '@shared/themes'
import { FitText } from './canvas/Canvas'

// Stage / confidence monitor: for the worship leader or preacher.
// High contrast, shows what is live NOW, what is NEXT, plus a clock, a stopwatch and any alert/timer.

const stageTheme = (max: number, color: string): Theme => ({
  ...BUILTIN_THEMES[0],
  id: `stage-${max}`,
  color,
  maxFontPx: max,
  shadow: 'none',
  anim: 'none',
  padX: 60,
  padY: 24,
  lineHeight: 1.15
})
const nowTheme = (scale: number): Theme => stageTheme(Math.round(110 * scale), '#ffffff')
const nextTheme = (scale: number): Theme => stageTheme(Math.round(56 * scale), '#8a93a6')

function useTick(ms: number): number {
  const [n, setN] = useState(Date.now())
  useEffect(() => {
    const t = setInterval(() => setN(Date.now()), ms)
    return () => clearInterval(t)
  }, [ms])
  return n
}

const mmss = fmtClock

function Block({ slide, theme, cls }: { slide: Slide | null; theme: Theme; cls: string }) {
  return (
    <div className={cls}>
      {slide ? <FitText lines={slide.lines} theme={theme} reference={slide.reference} /> : null}
    </div>
  )
}

export function Stage() {
  const [live, setLive] = useState<LiveState | null>(null)
  const start = useRef(Date.now())
  const now = useTick(500)
  useEffect(() => {
    window.lumina.getLive().then(setLive)
    return window.lumina.onLive(setLive)
  }, [])
  const cfg = { ...DEFAULT_STAGE, ...(live?.stage ?? {}) }
  const scale = cfg.textScale / 100
  const blank = !!live && live.mode !== 'show'
  const remaining = live?.timer ? Math.max(0, Math.ceil((live.timer.endsAt - now) / 1000)) : null
  const showTop = cfg.showStatus || cfg.showClock || cfg.showStopwatch
  const bigTimer = cfg.showTimer && remaining !== null
  const urgency = remaining === null ? '' : remaining === 0 ? 'done' : remaining <= 60 ? 'urgent' : remaining <= 300 ? 'soon' : ''
  return (
    <div className="stage">
      {showTop && (
        <div className="stage-top">
          {cfg.showStatus && (
            <span className={`stage-pill ${blank ? 'blank' : ''}`}>
              {!live || live.mode === 'show' ? 'LIVE' : live.mode.toUpperCase()}
            </span>
          )}
          <span className="stage-label">{cfg.showStatus ? (live?.slide?.label ?? '') : ''}</span>
          {(cfg.showClock || cfg.showStopwatch) && (
            <span className="stage-clock" onClick={() => (start.current = Date.now())}>
              {cfg.showClock && new Date(now).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              {cfg.showClock && cfg.showStopwatch && ' · '}
              {cfg.showStopwatch && mmss(Math.floor((now - start.current) / 1000))}
            </span>
          )}
        </div>
      )}
      {bigTimer && (
        <div className={`stage-bigtimer ${urgency}`}>
          {live?.timer?.label && <div className="sbt-label">{live.timer.label}</div>}
          <div className="sbt-time">{mmss(remaining!)}</div>
        </div>
      )}
      {cfg.showAlert && live?.alert && <div className="stage-alert">{live.alert}</div>}
      {cfg.showCurrent && <Block slide={live?.slide ?? null} theme={nowTheme(scale)} cls="stage-now" />}
      {cfg.showNext && (
        <>
          <div className="stage-next-label">NEXT</div>
          <Block slide={live?.next ?? null} theme={nextTheme(scale)} cls={cfg.showCurrent ? 'stage-next' : 'stage-now'} />
        </>
      )}
      {cfg.message && (
        <div
          key={cfg.messageRev}
          className={`stage-message ${cfg.messageColor ?? 'amber'}`}
          style={cfg.messageFlash ? { animation: `stageflash .7s ease-in-out ${cfg.messageFlash}` } : undefined}
        >
          {cfg.message}
        </div>
      )}
    </div>
  )
}
