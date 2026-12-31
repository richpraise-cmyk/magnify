import { useState } from 'react'
import { FONTS, BUILTIN_THEMES } from '@shared/themes'
import type { Slide, Theme } from '@shared/types'
import { allBackgrounds, allThemes, newSongId, useApp } from '../store'
import { Thumb } from '../canvas/Canvas'

const SAMPLE: Slide = {
  id: 'sample',
  kind: 'song',
  label: 'Sample',
  lines: ['Your word is a lamp', 'to my feet and a light', 'to my path']
}

function Seg<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="seg">
      {options.map(([v, label]) => (
        <button key={v} className={value === v ? 'active' : ''} onClick={() => onChange(v)}>{label}</button>
      ))}
    </div>
  )
}

function Row({ label, children, value }: { label: string; children: React.ReactNode; value?: string }) {
  return (
    <div className="ed-row">
      <label>{label}{value && <em>{value}</em>}</label>
      {children}
    </div>
  )
}

export function ThemeEditor() {
  const editingId = useApp((s) => s.editingTheme)
  const customThemes = useApp((s) => s.customThemes)
  const media = useApp((s) => s.media)
  const source = allThemes(customThemes).find((t) => t.id === editingId) ?? BUILTIN_THEMES[0]
  const isNew = editingId === 'new'
  const [draft, setDraft] = useState<Theme>(() =>
    isNew || source.builtin
      ? { ...source, id: `custom-${newSongId().slice(0, 8)}`, name: isNew ? 'My theme' : `${source.name} copy`, builtin: false }
      : source
  )
  const [bgId, setBgId] = useState(draft.defaultBg)
  const bgs = allBackgrounds(media)
  const bg = bgs.find((b) => b.id === bgId) ?? bgs[0]
  const set = (p: Partial<Theme>) => setDraft((d) => ({ ...d, ...p }))
  const a = useApp.getState
  const close = () => a().setUi({ editingTheme: null })
  const exists = customThemes.some((t) => t.id === draft.id)

  return (
    <div className="modal-backdrop" onMouseDown={close}>
      <div className="modal theme-editor" onMouseDown={(e) => e.stopPropagation()}>
        <div className="ed-preview">
          <div className="ed-screen">
            <Thumb slide={SAMPLE} mode="show" theme={draft} background={bg} />
          </div>
          <Row label="Preview background">
            <select className="field" value={bgId} onChange={(e) => { setBgId(e.target.value); set({ defaultBg: e.target.value }) }}>
              {bgs.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </Row>
          <p className="muted">The chosen background becomes this theme's default.</p>
        </div>
        <div className="ed-form">
          <h3>{exists ? 'Edit theme' : isNew ? 'New theme' : 'Customize theme'}</h3>
          <Row label="Name"><input className="field" value={draft.name} onChange={(e) => set({ name: e.target.value })} /></Row>
          <Row label="Font">
            <select className="field" value={draft.font} onChange={(e) => set({ font: e.target.value })}>
              {FONTS.map((f) => <option key={f.label} value={f.css}>{f.label}</option>)}
            </select>
          </Row>
          <Row label="Weight" value={String(draft.weight)}>
            <input type="range" min={400} max={800} step={100} value={draft.weight} onChange={(e) => set({ weight: +e.target.value })} />
          </Row>
          <Row label="Largest text size" value={`${draft.maxFontPx}px`}>
            <input type="range" min={40} max={180} step={2} value={draft.maxFontPx} onChange={(e) => set({ maxFontPx: +e.target.value })} />
          </Row>
          <Row label="Line spacing" value={draft.lineHeight.toFixed(2)}>
            <input type="range" min={0.9} max={1.6} step={0.02} value={draft.lineHeight} onChange={(e) => set({ lineHeight: +e.target.value })} />
          </Row>
          <Row label="Letter spacing" value={`${draft.letterSpacing.toFixed(2)}em`}>
            <input type="range" min={-0.03} max={0.15} step={0.005} value={draft.letterSpacing} onChange={(e) => set({ letterSpacing: +e.target.value })} />
          </Row>
          <Row label="Text color">
            <input type="color" value={draft.color} onChange={(e) => set({ color: e.target.value })} />
          </Row>
          <Row label="Align">
            <Seg value={draft.align} onChange={(v) => set({ align: v })} options={[['left', 'Left'], ['center', 'Center'], ['right', 'Right']]} />
          </Row>
          <Row label="Position">
            <Seg value={draft.vAlign} onChange={(v) => set({ vAlign: v })} options={[['top', 'Top'], ['center', 'Middle'], ['bottom', 'Bottom']]} />
          </Row>
          <Row label="Move text sideways" value={`${draft.offsetX ?? 0}px`}>
            <input type="range" min={-600} max={600} step={10} value={draft.offsetX ?? 0} onChange={(e) => set({ offsetX: +e.target.value })} />
          </Row>
          <Row label="Move text up / down" value={`${draft.offsetY ?? 0}px`}>
            <input type="range" min={-400} max={400} step={10} value={draft.offsetY ?? 0} onChange={(e) => set({ offsetY: +e.target.value })} />
          </Row>
          <Row label="Reference / credit">
            <Seg value={draft.refPlace ?? 'attached'} onChange={(v) => set({ refPlace: v })} options={[['attached', 'Under text'], ['top', 'Top edge'], ['bottom', 'Bottom edge']]} />
          </Row>
          <Row label="Reference align">
            <Seg value={draft.refAlign ?? draft.align} onChange={(v) => set({ refAlign: v })} options={[['left', 'Left'], ['center', 'Center'], ['right', 'Right']]} />
          </Row>
          <Row label="Reference size" value={`${draft.refScale ?? 100}%`}>
            <input type="range" min={40} max={220} step={10} value={draft.refScale ?? 100} onChange={(e) => set({ refScale: +e.target.value })} />
          </Row>
          <Row label="Shadow">
            <Seg value={draft.shadow} onChange={(v) => set({ shadow: v })} options={[['none', 'None'], ['soft', 'Soft'], ['strong', 'Strong'], ['outline', 'Outline']]} />
          </Row>
          <Row label="Animation">
            <Seg value={draft.anim} onChange={(v) => set({ anim: v })} options={[['none', 'Cut'], ['fade', 'Fade'], ['rise', 'Rise'], ['zoom', 'Zoom']]} />
          </Row>
          <Row label="Margins" value={`${draft.padX} / ${draft.padY}`}>
            <input type="range" min={20} max={320} step={10} value={draft.padX} onChange={(e) => set({ padX: +e.target.value })} />
            <input type="range" min={20} max={260} step={10} value={draft.padY} onChange={(e) => set({ padY: +e.target.value })} />
          </Row>
          <div className="ed-toggles">
            <label><input type="checkbox" checked={draft.italic} onChange={(e) => set({ italic: e.target.checked })} /> Italic</label>
            <label><input type="checkbox" checked={draft.uppercase} onChange={(e) => set({ uppercase: e.target.checked })} /> UPPERCASE</label>
            <label><input type="checkbox" checked={draft.bar} onChange={(e) => set({ bar: e.target.checked })} /> Bar behind text</label>
          </div>
          <div className="drawer-actions">
            {exists && (
              <button className="btn danger" onClick={() => { a().deleteTheme(draft.id); close() }}>Delete</button>
            )}
            <span className="spacer" />
            <button className="btn" onClick={close}>Cancel</button>
            <button
              className="btn primary"
              disabled={!draft.name.trim()}
              onClick={() => {
                a().saveTheme({ ...draft, name: draft.name.trim() })
                a().setTheme(draft.id)
                close()
                a().notify('Theme saved and applied')
              }}
            >
              Save &amp; use
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
