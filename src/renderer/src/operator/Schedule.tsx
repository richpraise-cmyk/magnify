import { MOD } from '../platform'
import { useState } from 'react'
import { BookOpen, Film, GripVertical, Music, Type, X, Plus, LayoutTemplate, Trash2 } from 'lucide-react'
import { Popover } from './Popover'
import { slidesOf } from '@shared/lyrics'
import { useApp } from '../store'

const ICON = { song: Music, scripture: BookOpen, text: Type, media: Film } as const
const TINT = { song: '#60a5fa', scripture: '#4ade80', text: '#94a3b8', media: '#f472b6' } as const

function TemplateMenu() {
  const templates = useApp((s) => s.templates)
  const count = useApp((s) => s.schedule.length)
  const [name, setName] = useState('')
  const a = (): ReturnType<typeof useApp.getState> => useApp.getState()
  return (
    <Popover
      align="left"
      trigger={(open, toggle) => (
        <button className={`icon-btn sm ${open ? 'on' : ''}`} title="Service templates" onClick={toggle}>
          <LayoutTemplate size={15} />
        </button>
      )}
    >
      {(close) => (
        <div className="pop-body tpl-pop">
          <h4>Service templates</h4>
          <p className="muted">Save this service's order (songs, readings, announcements) and start next Sunday from it.</p>
          <div className="row-btns tight">
            <input
              className="grow"
              placeholder="Template name, e.g. Sunday morning"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && count) { a().saveTemplate(name); setName('') }
              }}
            />
            <button className="btn sm primary" disabled={!count} onClick={() => { a().saveTemplate(name); setName('') }}>Save</button>
          </div>
          <div className="tpl-list">
            {templates.length === 0 && <small className="muted">No templates yet.</small>}
            {templates.map((t) => (
              <div className="tpl-row" key={t.id}>
                <span className="tpl-name">
                  {t.name}
                  <small>{t.items.length} items</small>
                </span>
                <button className="btn sm" onClick={() => { a().loadTemplate(t.id, 'replace'); close() }}>Start</button>
                <button className="btn sm" title="Add these items to the end of the current service" onClick={() => { a().loadTemplate(t.id, 'append'); close() }}>Add</button>
                <button className="x-btn" title="Delete template" onClick={() => a().deleteTemplate(t.id)}><Trash2 size={13} /></button>
              </div>
            ))}
          </div>
          <button className="btn sm" disabled={!count} onClick={() => { if (confirm('Clear the whole service? (You can undo with Ctrl+Z)')) { a().newService(); close() } }}>
            New empty service
          </button>
        </div>
      )}
    </Popover>
  )
}

export function Schedule() {
  const schedule = useApp((s) => s.schedule)
  const songs = useApp((s) => s.songs)
  const selectedId = useApp((s) => s.selectedId)
  const live = useApp((s) => s.live)
  const mode = useApp((s) => s.mode)
  const [dropAt, setDropAt] = useState<number | null>(null)
  const [dragFrom, setDragFrom] = useState<number | null>(null)

  const onDrop = (e: React.DragEvent, at: number) => {
    e.preventDefault()
    const a = useApp.getState()
    const songId = e.dataTransfer.getData('application/x-lumina-song')
    if (songId) a.insertSongAt(songId, at)
    else if (dragFrom != null) a.moveItem(dragFrom, at)
    setDropAt(null)
    setDragFrom(null)
  }
  const over = (e: React.DragEvent, i: number) => {
    e.preventDefault()
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
    setDropAt(e.clientY < r.top + r.height / 2 ? i : i + 1)
  }

  return (
    <section className="card schedule">
      <div className="card-head">
        <h3>Service</h3>
        <span className="count">{schedule.length}</span>
        <TemplateMenu />
        <button className="icon-btn sm" title={`Add (${MOD}+K)`} onClick={() => useApp.getState().setUi({ paletteOpen: true })}>
          <Plus size={15} />
        </button>
      </div>
      <div
        className="list"
        onDragOver={(e) => {
          e.preventDefault()
          if (!schedule.length) setDropAt(0)
        }}
        onDragLeave={() => setDropAt(null)}
        onDrop={(e) => onDrop(e, dropAt ?? schedule.length)}
      >
        {schedule.length === 0 && (
          <div className="empty-state">
            <p>Your service is empty.</p>
            <button className="btn primary" onClick={() => useApp.getState().setUi({ paletteOpen: true })}>
              <Plus size={15} /> Add something
            </button>
            <small>or drag a song in from the library</small>
          </div>
        )}
        {schedule.map((item, i) => {
          const Icon = ICON[item.type]
          const isLive = live?.itemId === item.id
          const n = slidesOf(item, songs).length
          return (
            <div key={item.id}>
              {dropAt === i && <div className="drop-line" />}
              <div
                className={`item ${item.id === selectedId ? 'selected' : ''} ${isLive ? 'is-live' : ''}`}
                draggable
                onDragStart={() => setDragFrom(i)}
                onDragEnd={() => {
                  setDragFrom(null)
                  setDropAt(null)
                }}
                onDragOver={(e) => over(e, i)}
                onClick={() => useApp.getState().select(item.id)}
                onDoubleClick={() => useApp.getState().goLive(item.id, 0)}
              >
                <GripVertical size={14} className="grip" />
                <span className="item-ico" style={{ color: TINT[item.type], background: `${TINT[item.type]}1f` }}>
                  <Icon size={15} />
                </span>
                <span className="item-main">
                  <span className="item-title">{item.title}</span>
                  <span className="item-sub">
                    {item.type === 'media' ? 'Plays full screen' : `${n} slide${n === 1 ? '' : 's'}`}
                    {item.type !== 'media' && (item.themeId || item.bgId) && ' · custom look'}
                  </span>
                </span>
                {isLive && mode === 'show' && (
                  <span className="eq" title="Live">
                    <i /><i /><i />
                  </span>
                )}
                <button
                  className="x-btn"
                  title="Remove"
                  onClick={(e) => {
                    e.stopPropagation()
                    useApp.getState().removeItem(item.id)
                  }}
                >
                  <X size={14} />
                </button>
              </div>
              {dropAt === schedule.length && i === schedule.length - 1 && <div className="drop-line" />}
            </div>
          )
        })}
      </div>
    </section>
  )
}
