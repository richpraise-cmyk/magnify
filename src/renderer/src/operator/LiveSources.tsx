import { useEffect, useRef, useState } from 'react'
import { Camera, Globe, Monitor, Plus, Radio } from 'lucide-react'
import type { LiveSource } from '@shared/types'
import { useApp } from '../store'

type Kind = 'camera' | 'screen' | 'stream'
interface Dev { id: string; label: string }
interface Scr { id: string; name: string; kind: 'screen' | 'window'; thumb: string }

/** Add a live feed: a camera, capture card or vision mixer, a screen or window, or a network stream. */
export function LiveSources() {
  const [kind, setKind] = useState<Kind>('camera')
  const [cams, setCams] = useState<Dev[]>([])
  const [mics, setMics] = useState<Dev[]>([])
  const [cam, setCam] = useState('')
  const [mic, setMic] = useState('')
  const [audio, setAudio] = useState(false)
  const [mirror, setMirror] = useState(false)
  const [scr, setScr] = useState<Scr[]>([])
  const [scrId, setScrId] = useState('')
  const [url, setUrl] = useState('')
  const [name, setName] = useState('')
  const [err, setErr] = useState('')
  const pv = useRef<HTMLVideoElement>(null)

  const loadDevices = async (): Promise<void> => {
    setErr('')
    try {
      // one short grab so the browser reveals the device names
      await window.lumina.askCamera() // macOS asks for permission here
      const s = await navigator.mediaDevices.getUserMedia({ video: true, audio: false }).catch(() => null)
      s?.getTracks().forEach((t) => t.stop())
      const all = await navigator.mediaDevices.enumerateDevices()
      const v = all.filter((d) => d.kind === 'videoinput').map((d, i) => ({ id: d.deviceId, label: d.label || `Camera ${i + 1}` }))
      const m = all.filter((d) => d.kind === 'audioinput').map((d, i) => ({ id: d.deviceId, label: d.label || `Microphone ${i + 1}` }))
      setCams(v)
      setMics(m)
      setCam((c) => c || v[0]?.id || '')
      if (!v.length) setErr('No camera or capture card found. Plug it in and press Refresh.')
    } catch {
      setErr('Could not look for cameras.')
    }
  }
  useEffect(() => { void loadDevices() }, [])
  useEffect(() => {
    if (kind === 'screen') void window.lumina.liveScreens().then((r) => { setScr(r); setScrId((c) => c || r[0]?.id || '') })
  }, [kind])

  // little preview of the chosen camera
  useEffect(() => {
    const v = pv.current
    if (kind !== 'camera' || !cam || !v) return
    let dead = false
    let st: MediaStream | null = null
    void navigator.mediaDevices.getUserMedia({ video: { deviceId: { exact: cam } }, audio: false }).then((s) => {
      if (dead) return s.getTracks().forEach((t) => t.stop())
      st = s
      v.srcObject = s
      void v.play().catch(() => undefined)
    }).catch(() => setErr('That device is busy or not allowed. Close other programs using it.'))
    return () => { dead = true; st?.getTracks().forEach((t) => t.stop()); v.srcObject = null }
  }, [kind, cam])

  const add = (): void => {
    let src: LiveSource
    let nm = name.trim()
    if (kind === 'camera') {
      const d = cams.find((c) => c.id === cam)
      src = { type: 'camera', deviceId: cam, label: d?.label, audio, audioDeviceId: audio ? mic || undefined : undefined, mirror }
      nm = nm || d?.label || 'Camera'
    } else if (kind === 'screen') {
      const d = scr.find((c) => c.id === scrId)
      if (!d) return setErr('Pick a screen or window first.')
      src = { type: 'screen', sourceId: d.id, label: d.name }
      nm = nm || d.name
    } else {
      if (!/^https?:\/\//i.test(url.trim())) return setErr('Paste a link that starts with http:// or https://')
      src = { type: 'stream', url: url.trim(), audio: true }
      nm = nm || 'Network stream'
    }
    setErr('')
    useApp.getState().addLiveSource(nm, src)
    setName('')
  }

  return (
    <div className="live-add">
      <div className="seg">
        <button className={kind === 'camera' ? 'active' : ''} onClick={() => setKind('camera')}><Camera size={13} /> Camera / capture</button>
        <button className={kind === 'screen' ? 'active' : ''} onClick={() => setKind('screen')}><Monitor size={13} /> Screen</button>
        <button className={kind === 'stream' ? 'active' : ''} onClick={() => setKind('stream')}><Globe size={13} /> Network</button>
      </div>
      {kind === 'camera' && (
        <>
          <p className="muted">Webcams, camera USB capture cards (HDMI to USB) and vision mixers show up here as cameras. NDI and SDI cards need their own driver or an app that turns them into a camera.</p>
          <select value={cam} onChange={(e) => setCam(e.target.value)} aria-label="Camera">
            {cams.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
          <video ref={pv} className="live-prev" muted playsInline />
          <label className="chk"><input type="checkbox" checked={audio} onChange={(e) => setAudio(e.target.checked)} /> Also play its sound on the output</label>
          {audio && (
            <select value={mic} onChange={(e) => setMic(e.target.value)} aria-label="Sound input">
              <option value="">Default sound input</option>
              {mics.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
          )}
          <label className="chk"><input type="checkbox" checked={mirror} onChange={(e) => setMirror(e.target.checked)} /> Mirror the picture</label>
          <button className="btn sm" onClick={() => void loadDevices()}>Refresh devices</button>
        </>
      )}
      {kind === 'screen' && (
        <>
          <p className="muted">Show a screen or a single window of this computer, for example a Zoom call, a PDF, a slideshow or a video player.</p>
          <div className="live-scr">
            {scr.map((s) => (
              <button key={s.id} className={s.id === scrId ? 'on' : ''} onClick={() => setScrId(s.id)} title={s.name}>
                <img src={s.thumb} alt="" /><span>{s.name}</span>
              </button>
            ))}
            {!scr.length && <span className="muted">Nothing to capture was found.</span>}
          </div>
        </>
      )}
      {kind === 'stream' && (
        <>
          <p className="muted">Paste a stream link: an HLS link (.m3u8) from a camera, a streaming service or an encoder, or a direct .mp4 / .webm link.</p>
          <input placeholder="https://example.com/live/stream.m3u8" value={url} onChange={(e) => setUrl(e.target.value)} />
        </>
      )}
      <input placeholder="Name (optional)" value={name} onChange={(e) => setName(e.target.value)} />
      {err && <p className="live-err">{err}</p>}
      <button className="btn primary" onClick={add}><Plus size={14} /> Add this live source</button>
      <p className="muted"><Radio size={12} /> Once added, it appears below. Add it to the service to show it full screen, or use it as the background behind words.</p>
    </div>
  )
}
