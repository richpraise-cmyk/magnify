import { BrandContext } from './brand/Logo'
import { brandOf } from '@shared/brands'
import { useEffect, useRef, useState } from 'react'
import type { LiveState } from '@shared/types'
import { DEFAULT_AUDIENCE } from '@shared/types'
import { BUILTIN_BACKGROUNDS, BUILTIN_THEMES } from '@shared/themes'
import { Canvas, ScaleBox } from './canvas/Canvas'

// The audience screen. It owns no data: it just draws whatever state the main process sends.
// That is why it is so reliable: nothing in here can get out of sync.

const EMPTY: LiveState = {
  slide: null,
  next: null,
  mode: 'logo',
  theme: BUILTIN_THEMES[0],
  background: BUILTIN_BACKGROUNDS[0],
  transitionMs: 450,
  alert: null,
  timer: null,
  seq: 0
}

export function Output() {
  const [live, setLive] = useState<LiveState>(EMPTY)
  useEffect(() => {
    window.lumina.getLive().then((s) => s.seq > 0 && setLive(s))
    return window.lumina.onLive(setLive)
  }, [])
  // Self-check: if a slide should be visible but nothing is, ask the main process to reload this page.
  const lastReload = useRef(0)
  useEffect(() => {
    if (live.mode !== 'show' || !live.slide || !live.slide.lines.some((l) => l.trim())) return
    const t = setTimeout(() => {
      const visible = [...document.querySelectorAll('.fit-text')].some((el) => {
        let o = 1
        for (let n: Element | null = el; n; n = n.parentElement) o *= parseFloat(getComputedStyle(n).opacity || '1')
        return o > 0.5
      })
      if (!visible && Date.now() - lastReload.current > 5000) {
        lastReload.current = Date.now()
        window.lumina.reportOutput('blank', live.seq)
      }
    }, live.transitionMs * 1.4 + 900)
    return () => clearTimeout(t)
  }, [live.seq, live.mode, live.slide, live.transitionMs])
  useEffect(() => {
    document.documentElement.dataset.brand = brandOf(live.brand).id
  }, [live.brand])
  const aud = { ...DEFAULT_AUDIENCE, ...(live.audience ?? {}) }
  return (
    <BrandContext.Provider value={brandOf(live.brand).id}>
    <div className="fullscreen">
      <ScaleBox>
        <Canvas
          slide={live.slide}
          mode={live.mode}
          theme={live.theme}
          background={live.background}
          transitionMs={live.transitionMs}
          alert={aud.showAlert ? live.alert : null}
          timer={aud.showTimer ? live.timer : null}
          video={live.video}
          logoBg={live.logo ?? null}
        />
      </ScaleBox>
    </div>
    </BrandContext.Provider>
  )
}
