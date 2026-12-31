import { useEffect, useState } from 'react'
import type { LiveState } from '@shared/types'

/** The state exactly as the output window receives it (a true mirror, via the main process). */
export function useLiveState(): LiveState | null {
  const [live, setLive] = useState<LiveState | null>(null)
  useEffect(() => {
    window.lumina.getLive().then(setLive)
    return window.lumina.onLive(setLive)
  }, [])
  return live
}

/** Run an async lookup whenever `deps` change (after a short pause), ignoring out-of-date answers. */
export function useAsync<T>(fn: () => Promise<T>, deps: unknown[], delay: number, initial: T): T {
  const [value, setValue] = useState<T>(initial)
  useEffect(() => {
    let cancelled = false
    const t = setTimeout(() => {
      fn().then((v) => !cancelled && setValue(v)).catch(() => !cancelled && setValue(initial))
    }, delay)
    return () => {
      cancelled = true
      clearTimeout(t)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  return value
}
