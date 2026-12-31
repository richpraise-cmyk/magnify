// The operator's Live monitor registers its video element here so the control bar can read the
// real position and length of the clip that is on air.
export const videoBus: { el: HTMLVideoElement | null } = { el: null }

// ── Still pictures of videos (so tiles and previews never decode a whole movie) ──
const cache = new Map<string, string | null>()
const waiting = new Map<string, Promise<string | null>>()
let running = 0
const queue: (() => void)[] = []

function grab(url: string): Promise<string | null> {
  return new Promise((resolve) => {
    const v = document.createElement('video')
    v.crossOrigin = 'anonymous'
    v.muted = true
    v.preload = 'metadata'
    v.playsInline = true
    const done = (r: string | null): void => {
      v.removeAttribute('src')
      v.load()
      resolve(r)
    }
    const timeout = setTimeout(() => done(null), 8000)
    v.onerror = () => { clearTimeout(timeout); done(null) }
    v.onloadedmetadata = () => {
      v.currentTime = Math.min(1, (v.duration || 2) * 0.1)
    }
    v.onseeked = () => {
      clearTimeout(timeout)
      try {
        const c = document.createElement('canvas')
        c.width = 320
        c.height = 180
        c.getContext('2d')!.drawImage(v, 0, 0, 320, 180)
        done(c.toDataURL('image/jpeg', 0.7))
      } catch {
        done(null)
      }
    }
    v.src = url
  })
}

export function videoPoster(url: string): Promise<string | null> {
  if (cache.has(url)) return Promise.resolve(cache.get(url)!)
  let p = waiting.get(url)
  if (!p) {
    p = new Promise<string | null>((resolve) => {
      const run = (): void => {
        running++
        void grab(url).then((r) => {
          cache.set(url, r)
          waiting.delete(url)
          running--
          queue.shift()?.()
          resolve(r)
        })
      }
      if (running < 2) run()
      else queue.push(run)
    })
    waiting.set(url, p)
  }
  return p
}
export const cachedPoster = (url: string): string | null | undefined => cache.get(url)
