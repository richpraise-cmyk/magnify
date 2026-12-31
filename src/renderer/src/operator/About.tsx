import { useEffect, useState } from 'react'
import { Bug, Copy, ExternalLink, FolderOpen } from 'lucide-react'
import type { AppInfo } from '@shared/app'
import { APP_TAGLINE, FEEDBACK_URL } from '@shared/app'
import { useApp } from '../store'
import { Logo } from '../brand/Logo'

const OS: Record<string, string> = { win32: 'Windows', darwin: 'macOS', linux: 'Linux' }

/** Settings → About: version, feedback link and a one-click copy of the details a bug report needs. */
export function AboutPanel() {
  const [info, setInfo] = useState<AppInfo | null>(null)
  useEffect(() => { void window.lumina.appInfo().then(setInfo) }, [])
  const copy = async (): Promise<void> => {
    const s = useApp.getState()
    const log = await window.lumina.logTail()
    const text = [
      `Magnify ${info?.version ?? ''} (${info?.isPackaged ? 'installed' : 'from source'})`,
      `${OS[info?.platform ?? ''] ?? info?.platform} ${info?.arch}, Electron ${info?.electron}, Chromium ${info?.chrome}`,
      `Screens: ${s.displays.map((d) => `${d.label || 'display'} ${d.width}x${d.height}`).join('; ')}`,
      `Outputs open: ${JSON.stringify(s.outputs)}`,
      `Bibles: ${s.bibles.length}; Songs in service: ${s.schedule.length} items`,
      `Listening: ${s.listening}`,
      '', 'Recent log:', log || '(empty)'
    ].join('\n')
    await window.lumina.copyText(text)
    s.notify('Details copied. Paste them into your feedback message.')
  }
  return (
    <div className="pop-body about">
      <div className="about-head">
        <Logo size={56} />
        <div>
          <b className="about-name">MAGNIFY</b>
          <small className="muted">{APP_TAGLINE}</small>
          <small className="muted">Beta {info?.version ?? ''} · {OS[info?.platform ?? ''] ?? info?.platform} {info?.arch}</small>
        </div>
      </div>
      <p className="muted">Thank you for testing. Tell us what works, what is confusing and what is missing. Use “Copy details” first so your message carries the technical information.</p>
      <div className="row-btns tight">
        <button className="btn primary grow" onClick={() => void window.lumina.openExternal(FEEDBACK_URL)}><Bug size={14} /> Send feedback</button>
        <button className="btn grow" onClick={() => void copy()}><Copy size={14} /> Copy details</button>
      </div>
      <div className="row-btns tight">
        <button className="btn sm grow" onClick={() => void window.lumina.dataOpen()}><FolderOpen size={13} /> Data folder</button>
        <button className="btn sm grow" onClick={() => void window.lumina.showLog()}><ExternalLink size={13} /> Show log file</button>
        <button className="btn sm grow" onClick={() => useApp.getState().setUi({ welcomeOpen: true })}>Quick start</button>
      </div>
    </div>
  )
}
