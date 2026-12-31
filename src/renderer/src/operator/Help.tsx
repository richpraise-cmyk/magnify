import { MOD } from '../platform'
import { X } from 'lucide-react'
import { useApp } from '../store'

const KEYS: [string, string][] = [
  [`${MOD} + K`, 'Search songs, lyrics, scripture'],
  ['Shift + Enter (in search)', 'Add to service and go live'],
  ['Space  →  PageDown', 'Next slide (continues into the next item)'],
  ['←  PageUp', 'Previous slide'],
  ['↑  ↓', 'Move the preview selection'],
  ['Enter', 'Send the previewed slide live'],
  ['C', 'Clear text (keeps background)'],
  ['B', 'Black screen'],
  ['L', 'Logo screen'],
  [`${MOD} + Z`, 'Undo (Shift for redo)'],
  ['Double-click a slide', 'Go live instantly'],
  ['Bible: ↑ ↓', 'Next / previous verse (in the Bible box)'],
  ['Bible: Page Up / Down', 'Previous / next chapter'],
  ['Bible: Enter', 'Show the verse (Shift+Enter: add only)'],
  ['?', 'Show this help']
]

export function Help() {
  const close = () => useApp.getState().setUi({ helpOpen: false })
  return (
    <div className="modal-backdrop" onMouseDown={close}>
      <div className="modal help" onMouseDown={(e) => e.stopPropagation()}>
        <div className="panel-head">
          <h3>Keyboard shortcuts</h3>
          <button className="icon-btn sm" onClick={close}><X size={15} /></button>
        </div>
        <div className="keys">
          {KEYS.map(([k, d]) => (
            <div key={k} className="key-row"><kbd>{k}</kbd><span>{d}</span></div>
          ))}
        </div>
      </div>
    </div>
  )
}
