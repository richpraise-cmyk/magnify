import { useEffect, useState } from 'react'
import { useApp } from '../store'

/** Thin bar along the bottom, like most desktop software: what is loaded and what is on screen. */
export function StatusBar() {
  const songs = useApp((s) => s.songs.length)
  const bible = useApp((s) => s.bibles.find((b) => b.id === s.bibleId)?.name ?? '')
  const items = useApp((s) => s.schedule.length)
  const outputs = useApp((s) => s.outputs)
  const mode = useApp((s) => s.mode)
  const liveId = useApp((s) => s.live?.itemId ?? null)
  const liveTitle = useApp((s) => (s.live ? (s.schedule.find((i) => i.id === s.live!.itemId)?.title ?? '') : ''))
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 15000)
    return () => clearInterval(t)
  }, [])
  const state = !outputs.output ? 'Output off' : mode === 'black' ? 'Screen black' : mode === 'logo' ? 'Logo' : mode === 'clear' ? 'Text cleared' : liveId ? 'On screen' : 'Ready'
  return (
    <footer className="statusbar">
      <span>{items} in service</span>
      <span>{songs.toLocaleString()} {songs === 1 ? 'song' : 'songs'}</span>
      <span>{bible}</span>
      <span className="spacer" />
      {liveId && <span className="sb-live">{liveTitle}</span>}
      <span className={outputs.output ? 'sb-on' : 'sb-off'}>{state}</span>
      <span>{now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
    </footer>
  )
}
