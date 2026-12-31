import { useEffect, useMemo, useRef, useState } from 'react'
import { BookOpen, ChevronLeft, ChevronRight, Download, Image, Megaphone, Music, Palette, Pencil, Play, Plus, Trash2, Type, Upload, type LucideIcon } from 'lucide-react'
import { bibleAbbr, formatRef, parseReference, suggestBooks } from '@shared/bible'
import { useApp, type DockTab } from '../store'
import { useAsync } from '../hooks'
import { OverlaysPanel } from './Look'
import { Thumb } from '../canvas/Canvas'
import { allBackgrounds, useLook } from '../store'

const TABS: { id: DockTab; label: string; icon: LucideIcon }[] = [
  { id: 'songs', label: 'Songs', icon: Music },
  { id: 'scripture', label: 'Bible', icon: BookOpen },
  { id: 'text', label: 'Text', icon: Type },
  { id: 'media', label: 'Media', icon: Image },
  { id: 'overlays', label: 'Overlays', icon: Megaphone }
]

export function Dock() {
  const tab = useApp((s) => s.dockTab)
  const alert = useApp((s) => s.alert)
  const timer = useApp((s) => s.timer)
  return (
    <section className="card dock">
      <nav className="rail">
        {TABS.map((t) => (
          <button
            key={t.id}
            className={tab === t.id ? 'active' : ''}
            onClick={() => useApp.getState().setUi({ dockTab: t.id })}
            title={t.label}
          >
            <t.icon size={19} />
            <span>{t.label}</span>
            {t.id === 'overlays' && (alert || timer) && <i className="rail-dot" />}
          </button>
        ))}
      </nav>
      <div className="dock-body">
        {tab === 'songs' && <SongsPanel />}
        {tab === 'scripture' && <ScripturePanel />}
        {tab === 'text' && <TextPanel />}
        {tab === 'media' && <MediaQuick />}
        {tab === 'overlays' && <OverlaysPanel />}
      </div>
    </section>
  )
}

const SHOW_MAX = 300

export function SongsPanel() {
  const songs = useApp((s) => s.songs)
  const [q, setQ] = useState('')
  const page = useApp((s) => s.page)
  const sorted = useMemo(
    () => [...songs].sort((x, y) => x.title.localeCompare(y.title, undefined, { sensitivity: 'base' })),
    [songs]
  )
  // Typing runs a ranked full-text search in the database (titles first, then lyrics).
  const hits = useAsync(
    () => (q.trim() ? window.lumina.songsSearch(q, 100) : Promise.resolve(null)),
    [q, songs],
    90,
    null
  )
  const shown = (q.trim() ? hits : sorted) ?? sorted
  const a = useApp.getState
  return (
    <>
      <div className="panel-head">
        <h3>Songs <small>{q.trim() ? `${shown.length} match${shown.length === 1 ? '' : 'es'}` : `${songs.length.toLocaleString()} in library`}</small></h3>
        <button className="btn sm primary" onClick={() => a().setUi({ editingSong: 'new' })}>
          <Plus size={14} /> New song
        </button>
      </div>
      <input className="field" placeholder="Search titles and lyrics…" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="row-btns tight">
        <button className="btn sm grow" onClick={() => a().importSongs()} title="PowerPoint (.pptx), OpenSong, ChordPro, text files, or a Magnify backup">
          <Upload size={13} /> Import songs
        </button>
        <button className="btn sm grow" onClick={() => a().exportSongs()} title="Save all songs to one backup file">
          <Download size={13} /> Back up
        </button>
      </div>
      <div className="row-btns tight">
        <button className="btn sm grow" onClick={() => a().importEasyWorship()} title="Choose your whole EasyWorship folder (songs and .ewb Bibles). It is only read, never changed">
          <Upload size={13} /> Import EasyWorship folder
        </button>
      </div>
      <div className="list">
        {shown.slice(0, SHOW_MAX).map((s) => (
          <div
            key={s.id}
            className="lib-row"
            draggable
            onDragStart={(e) => e.dataTransfer.setData('application/x-lumina-song', s.id)}
            onClick={() => page === 'library' && a().setUi({ editingSong: s.id })}
            onDoubleClick={() => a().addSongItem(s.id)}
            title={page === 'library' ? 'Click to edit, double-click to add to the service' : 'Double-click to add, or drag into the service'}
          >
            <span className="lib-main">
              <b>{s.title}</b>
              {s.author && <small>{s.author}</small>}
            </span>
            <button className="x-btn" title="Edit" onClick={() => a().setUi({ editingSong: s.id })}><Pencil size={14} /></button>
            <button className="x-btn add" title="Add to service" onClick={() => a().addSongItem(s.id)}><Plus size={15} /></button>
          </div>
        ))}
        {shown.length > SHOW_MAX && <div className="empty">Showing {SHOW_MAX} of {shown.length.toLocaleString()}. Type to narrow the list.</div>}
        {!shown.length && <div className="empty">{q.trim() ? 'No songs match.' : 'No songs yet. Add one, or import your library.'}</div>}
      </div>
    </>
  )
}

function ScripturePanel() {
  const [q, setQ] = useState('')
  const [pick, setPick] = useState<{ s: number; e: number } | null>(null)
  const bibles = useApp((s) => s.bibles)
  const bibleId = useApp((s) => s.bibleId)
  const bible = bibles.find((b) => b.id === bibleId)
  const ref = useMemo(() => parseReference(q), [q])
  const chapter = useAsync(
    () => (ref ? window.lumina.bibleLookup(bibleId, { book: ref.book, chapter: ref.chapter }) : Promise.resolve([])),
    [ref?.book, ref?.chapter, bibleId],
    0,
    []
  )
  const [allT, setAllT] = useState(true)
  const hits = useAsync(
    () => (!ref && q.trim().length > 2 ? (allT ? window.lumina.bibleSearchAll(q, 40) : window.lumina.bibleSearch(bibleId, q, 25).then((r) => r.map((h) => ({ ...h, bible: bibleId })))) : Promise.resolve([])),
    [ref, q, bibleId, allT],
    120,
    []
  )
  const books = useMemo(() => (ref ? [] : suggestBooks(q.replace(/\s+\d.*$/, ''))), [ref, q])
  const listRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const a = useApp.getState

  // The verses that will be shown: clicked range, else what was typed, else the whole chapter.
  const sel = useMemo(() => {
    if (!ref || !chapter.length) return null
    if (pick) return pick
    if (ref.start == null) return { s: chapter[0].n, e: chapter[chapter.length - 1].n }
    return { s: ref.start, e: ref.end ?? ref.start }
  }, [ref, chapter, pick])
  const selRef = ref && sel ? { book: ref.book, chapter: ref.chapter, start: sel.s, end: sel.e } : null
  const whole = !!ref && ref.start == null && !pick

  useEffect(() => {
    listRef.current?.querySelector('.verse.sel')?.scrollIntoView({ block: 'nearest' })
  }, [sel?.s, chapter])

  const go = (live: boolean) => {
    if (!selRef) return
    void a().addScriptureItem(whole ? { book: selRef.book, chapter: selRef.chapter } : selRef, live)
  }
  const type = (v: string) => {
    setQ(v)
    setPick(null)
  }
  const step = (d: number) => {
    if (!ref || !sel) return
    const max = chapter[chapter.length - 1]?.n ?? 1
    const n = Math.min(max, Math.max(1, (d > 0 ? sel.e : sel.s) + d))
    setQ(`${ref.book} ${ref.chapter}:${n}`)
    setPick(null)
  }
  const chap = (d: number) => {
    if (!ref) return
    const c = Math.max(1, ref.chapter + d)
    type(`${ref.book} ${c}`)
  }
  const clickVerse = (n: number, shift: boolean) => {
    if (shift && sel) setPick({ s: Math.min(sel.s, n), e: Math.max(sel.e, n) })
    else setPick({ s: n, e: n })
  }
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      if (selRef) go(!e.shiftKey)
      else if (books.length === 1) type(books[0] + ' ')
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      step(1)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      step(-1)
    } else if (e.key === 'PageDown') {
      e.preventDefault()
      chap(1)
    } else if (e.key === 'PageUp') {
      e.preventDefault()
      chap(-1)
    } else if (e.key === 'Escape') type('')
  }
  const label = selRef ? formatRef(whole ? { book: selRef.book, chapter: selRef.chapter } : selRef) : ''

  return (
    <>
      <div className="panel-head">
        <h3>Bible</h3>
        <div className="row-btns tight">
          <button className="btn sm" onClick={() => a().setUi({ bibleStoreOpen: true })} title="Download more Bibles from GitHub">
            <Download size={13} /> Get more
          </button>
          <button className="btn sm" onClick={() => a().importBible()} title="Import a Bible file from this computer (JSON or text)">
            <Upload size={13} /> Import
          </button>
          {bibles.length > 1 && (
            <button className="icon-btn sm" title={`Remove ${bible?.name ?? 'this Bible'}`} onClick={() => confirm(`Remove “${bible?.name}” from Magnify?`) && a().deleteBible(bibleId)}>
              <Trash2 size={14} />
            </button>
          )}
        </div>
      </div>
      <select className="bible-pick" value={bibleId} onChange={(e) => a().setBible(e.target.value)} title="Translation">
        {bibles.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
      </select>
      <input
        ref={inputRef}
        className="field bible-input"
        autoFocus
        placeholder="Type a verse: jn 3:16 · ps 23 · rom 8 28   (or a word)"
        value={q}
        onChange={(e) => type(e.target.value)}
        onKeyDown={onKey}
      />
      {!ref && q.trim().length > 2 && (
        <label className="bible-all"><input type="checkbox" checked={allT} onChange={(e) => setAllT(e.target.checked)} /> Search words in all {bibles.length} translations</label>
      )}
      {!!books.length && !ref && (
        <div className="chips pad-x">
          {books.map((b) => <button key={b} className="chip" onClick={() => { type(b + ' '); inputRef.current?.focus() }}>{b}</button>)}
        </div>
      )}
      {ref && (
        <div className="chapter-bar">
          <button className="icon-btn sm" title="Previous chapter (Page Up)" onClick={() => chap(-1)}><ChevronLeft size={15} /></button>
          <b>{ref.book} {ref.chapter}</b>
          <button className="icon-btn sm" title="Next chapter (Page Down)" onClick={() => chap(1)}><ChevronRight size={15} /></button>
        </div>
      )}
      <div className="list bible-list" ref={listRef}>
        {ref && chapter.map((v) => (
          <div
            key={v.n}
            className={'verse' + (sel && v.n >= sel.s && v.n <= sel.e ? ' sel' : '')}
            onClick={(e) => clickVerse(v.n, e.shiftKey)}
            onDoubleClick={() => { setPick({ s: v.n, e: v.n }); void a().addScriptureItem({ book: ref.book, chapter: ref.chapter, start: v.n }, true) }}
            title="Click to select · Shift+click for a range · double-click to show"
          >
            <b>{v.n}</b> {v.text}
          </div>
        ))}
        {ref && !chapter.length && <div className="empty">{formatRef(ref)} is not in “{bible?.name}”.</div>}
        {hits.map((h, i) => (
          <div key={i} className="lib-row verse-hit" onClick={() => { if (h.bible !== bibleId) a().setBible(h.bible); type(`${h.book} ${h.chapter}:${h.verse}`) }} onDoubleClick={() => { if (h.bible !== bibleId) a().setBible(h.bible); void a().addScriptureItem({ book: h.book, chapter: h.chapter, start: h.verse }, true) }}>
            <span className="lib-main"><b>{h.book} {h.chapter}:{h.verse}<i className="bb">{bibleAbbr(h.bible, bibles.find((b) => b.id === h.bible)?.name)}</i></b><small>{h.text}</small></span>
            <button className="x-btn add" title="Add to service" onClick={(e) => { e.stopPropagation(); if (h.bible !== bibleId) a().setBible(h.bible); void a().addScriptureItem({ book: h.book, chapter: h.chapter, start: h.verse }) }}><Plus size={15} /></button>
          </div>
        ))}
        {!ref && q.trim().length > 2 && !hits.length && !books.length && <div className="empty">No verses match.</div>}
        {!q && (
          <div className="empty">
            Type a reference and press <b>Enter</b> to put it on screen.<br />
            <b>↑ ↓</b> next / previous verse · <b>Page Up / Down</b> chapter · <b>Shift+Enter</b> add to service only.
            {bible && bible.verses < 1000 ? ' You are using the small sample Bible: more are installing.' : ''}
          </div>
        )}
      </div>
      {selRef && (
        <div className="bible-actions">
          <button className="btn primary grow" onClick={() => go(true)}><Play size={14} /> Show {label}</button>
          <button className="btn" onClick={() => go(false)} title="Add to the service without showing it (Shift+Enter)"><Plus size={14} /> Add</button>
        </div>
      )}
    </>
  )
}

function TextPanel() {
  const [cd, setCd] = useState('09:30')
  const [title, setTitle] = useState('')
  const [text, setText] = useState('')
  return (
    <>
      <div className="panel-head"><h3>Text slides</h3></div>
      <p className="muted pad">For announcements, sermon points, welcome messages. A blank line starts a new slide.</p>
      <input className="field" placeholder="Title (e.g. Announcements)" value={title} onChange={(e) => setTitle(e.target.value)} />
      <textarea className="field grow" placeholder={'Welcome!\nWe are glad you are here\n\nNext slide…'} value={text} onChange={(e) => setText(e.target.value)} />
      <div className="row-btns tight" style={{ flexWrap: 'wrap', padding: '0 4px' }}>
        <button className="btn sm" title="Several slides, each one stays a few seconds, then repeats" onClick={() => {
          setTitle('Announcements'); setText('Announcements\n\nBible study\nWednesday 7 PM\n\nYouth fellowship\nFriday 6 PM')
        }}>Announcements template</button>
        <input type="time" className="field" style={{ width: 110, flex: 'none' }} value={cd} onChange={(e) => setCd(e.target.value)} title="Service start time" />
        <button className="btn sm" title="Live countdown to that time, shown big on screen" disabled={!cd} onClick={() => useApp.getState().addCountdownItem(cd)}>Add countdown</button>
      </div>
      <button
        className="btn primary wide"
        disabled={!text.trim()}
        onClick={() => {
          useApp.getState().addTextItem(title.trim(), text)
          setTitle('')
          setText('')
        }}
      >
        Add to service
      </button>
    </>
  )
}


/** Quick media shelf for the live desk: add clips and pictures to the service, or use one as the background. */
function MediaQuick() {
  const media = useApp((s) => s.media)
  const bgId = useApp((s) => s.bgId)
  const selectedId = useApp((s) => s.selectedId)
  const look = useLook(selectedId)
  const bgs = useMemo(() => allBackgrounds(media).filter((b) => b.file), [media])
  const a = useApp.getState
  const [kind, setKind] = useState<'video' | 'image' | 'live'>('video')
  const list = bgs.filter((b) => b.kind === kind)
  return (
    <>
      <div className="panel-head">
        <h3>Media</h3>
        <button className="btn sm" onClick={() => a().setUi({ page: 'media' })}>Open library</button>
      </div>
      <div className="seg mq-seg">
        <button className={kind === 'video' ? 'active' : ''} onClick={() => setKind('video')}>Videos</button>
        <button className={kind === 'image' ? 'active' : ''} onClick={() => setKind('image')}>Pictures</button>
        <button className={kind === 'live' ? 'active' : ''} onClick={() => setKind('live')}>Live</button>
      </div>
      <p className="muted pad">Add a video to the service and it plays full screen. Several in a row play back to back.</p>
      <div className="list mq-list">
        {list.map((b) => {
          const mid = b.id.replace('media:', '')
          return (
            <div className="mq-row" key={b.id}>
              <span className="mq-thumb"><Thumb slide={null} mode="show" theme={look.theme} background={b} /></span>
              <span className="mq-main">
                <b title={b.name}>{b.name}</b>
                <span className="mq-btns">
                  <button className="btn sm primary" onClick={() => a().addMediaItem(mid)}><Plus size={13} /> Add to service</button>
                  <button className={`btn sm ${bgId === b.id ? 'on' : ''}`} title="Use as the background behind words" onClick={() => a().setBackground(bgId === b.id ? null : b.id)}>
                    {bgId === b.id ? 'Background ✓' : 'As background'}
                  </button>
                </span>
              </span>
            </div>
          )
        })}
        {!list.length && (
          <div className="empty">
            No {kind === 'video' ? 'videos' : kind === 'live' ? 'live sources' : 'pictures'} yet.
            <br />{kind === 'live' ? <button className="btn sm" onClick={() => a().setUi({ page: 'media' })}>Add a camera or stream</button> : <button className="btn sm" onClick={() => a().importMedia()}><Upload size={13} /> Import</button>}
          </div>
        )}
      </div>
    </>
  )
}
