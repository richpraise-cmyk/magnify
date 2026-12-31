import { Mic, Monitor, Music2, BookOpen, X } from 'lucide-react'
import { useApp } from '../store'
import { Logo } from '../brand/Logo'
import { MOD } from '../platform'

/** Shown the first time Magnify opens (and from Help → Welcome). Four steps and a way to begin. */
export function Welcome() {
  const close = () => {
    useApp.getState().setUi({ welcomeOpen: false })
    void window.lumina.storeSet('welcomed', true)
  }
  const go = (page: 'library' | 'outputs' | 'settings') => { useApp.getState().setUi({ page }); close() }
  const steps = [
    { icon: <Music2 size={20} />, title: 'Add your songs', text: 'Library → import from PowerPoint, EasyWorship, OpenSong or text, or type a new song.', act: () => go('library'), label: 'Open Library' },
    { icon: <BookOpen size={20} />, title: 'Find any verse fast', text: `Press ${MOD} K and type a reference like “john 3:16”, or part of a song or verse.`, act: close, label: 'Got it' },
    { icon: <Monitor size={20} />, title: 'Open the projector', text: 'Outputs → choose the screen and press Start. Preview is on the left, Live on the right.', act: () => go('outputs'), label: 'Open Outputs' },
    { icon: <Mic size={20} />, title: 'Let Magnify listen', text: 'Settings → Listening finds verses as the preacher speaks. Everything waits in Preview for you to confirm.', act: () => go('settings'), label: 'Open Settings' }
  ]
  return (
    <div className="modal-backdrop" onMouseDown={close}>
      <div className="modal welcome" onMouseDown={(e) => e.stopPropagation()} role="dialog" aria-label="Welcome to Magnify">
        <button className="icon-btn sm welcome-x" onClick={close} title="Close"><X size={15} /></button>
        <div className="welcome-hero">
          <Logo size={72} />
          <h2>Welcome to <span>MAGNIFY</span></h2>
          <p>Presentation software for live worship. This is a beta: you are helping to shape it.</p>
        </div>
        <div className="welcome-steps">
          {steps.map((s, i) => (
            <div key={s.title} className="welcome-step">
              <span className="ws-icon">{s.icon}</span>
              <div><b>{i + 1}. {s.title}</b><p>{s.text}</p></div>
              <button className="btn sm" onClick={s.act}>{s.label}</button>
            </div>
          ))}
        </div>
        <div className="welcome-foot">
          <small className="muted">Found a problem or have an idea? Settings → About → Send feedback.</small>
          <button className="btn primary" onClick={close}>Start using Magnify</button>
        </div>
      </div>
    </div>
  )
}
