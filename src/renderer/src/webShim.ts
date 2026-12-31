import type { LiveState } from '@shared/types'

/**
 * Lets the projector screen run in a plain browser (OBS / vMix "browser source", or any browser on the network).
 * Data comes over HTTP from the app instead of through Electron. Only the output screen needs it.
 */
export function installWebShim(): void {
  const q = new URLSearchParams(location.search)
  const t = q.get('t') ?? ''
  if (q.get('alpha')) document.documentElement.classList.add('alpha')
  const rewrite = <T extends { url?: string } | null | undefined>(bg: T): T => {
    const u = bg?.url
    return u && u.startsWith('lumina-media://media/')
      ? ({ ...bg, url: `/media/${u.slice('lumina-media://media/'.length)}?t=${t}` } as T)
      : bg
  }
  const fix = (s: LiveState | null): LiveState => {
    if (!s) return { seq: 0 } as LiveState
    return { ...s, background: rewrite(s.background), logo: rewrite(s.logo) }
  }
  const api = {
    getLive: async () => fix((await (await fetch(`/live?t=${t}`)).json()) as LiveState | null),
    onLive: (cb: (s: LiveState) => void) => {
      const es = new EventSource(`/livestream?t=${t}`)
      es.onmessage = (e) => cb(fix(JSON.parse(e.data) as LiveState))
      return () => es.close()
    },
    reportOutput: () => undefined,
    dataInfo: async () => ({ dir: '', bibles: [] }),
    dataOpen: async () => undefined,
    dataRecoverBibles: async () => ({ ok: false, message: '' }),
    listenKeyGet: async () => '',
    listenKeySet: async () => undefined,
    listenKeyTest: async () => ({ ok: false, error: 'Not available here.' }),
    appInfo: async () => ({ version: 'web', platform: 'web', arch: '', electron: '', chrome: '', dataDir: '', logFile: '', isPackaged: false }),
    openExternal: async (u: string) => void window.open(u, '_blank'),
    copyText: async (t: string) => void navigator.clipboard?.writeText(t),
    showLog: async () => undefined,
    logTail: async () => '',
    askCamera: async () => true,
    onMenu: () => () => undefined,
    liveScreens: async () => [],
    listenStatus: async () => ({ engine: false, models: [], running: false }),
    listenDownload: async () => ({ ok: false, error: 'Not available here' }),
    onListenProgress: () => () => undefined,
    listenStart: async () => ({ ok: false, error: 'Not available here' }),
    listenStop: async () => undefined,
    listenAudio: () => undefined,
    onListenText: () => () => undefined,
    bibleQuote: async () => [],
    bibleSearchAll: async () => []
  }
  ;(window as unknown as { lumina: unknown }).lumina = api
}
