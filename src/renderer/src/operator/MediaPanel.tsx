import { LiveSources } from './LiveSources'
import { Radio } from 'lucide-react'
import { memo, useEffect, useMemo, useState } from 'react'
import {
  Check, Film, Image as ImageIcon, LayoutGrid, Music, Pause, Play, Search, Sparkles, Square, Trash2, Upload, Volume2
} from 'lucide-react'
import type { Background, MediaFile, Theme } from '@shared/types'
import { mediaUrl } from '@shared/themes'
import { useApp, useLook, allBackgrounds } from '../store'
import { Thumb } from '../canvas/Canvas'

type Tab = 'all' | 'builtin' | 'image' | 'video' | 'audio' | 'live'
const TABS: { id: Tab; label: string; icon: typeof Film }[] = [
  { id: 'all', label: 'All', icon: LayoutGrid },
  { id: 'image', label: 'Images', icon: ImageIcon },
  { id: 'video', label: 'Videos', icon: Film },
  { id: 'audio', label: 'Audio', icon: Music },
  { id: 'live', label: 'Live', icon: Radio },
  { id: 'builtin', label: 'Built-in', icon: Sparkles }
]

// ── one audio player for the whole app, so music keeps playing while you switch tabs ──
const player = typeof Audio !== 'undefined' ? new Audio() : (null as unknown as HTMLAudioElement)
function useAudio(): HTMLAudioElement {
  const [, tick] = useState(0)
  useEffect(() => {
    const f = (): void => tick((n) => n + 1)
    const ev = ['play', 'pause', 'ended', 'volumechange', 'loadstart']
    ev.forEach((e) => player.addEventListener(e, f))
    return () => ev.forEach((e) => player.removeEventListener(e, f))
  }, [])
  return player
}

function AudioList({ files, q }: { files: MediaFile[]; q: string }) {
  const p = useAudio()
  const current = decodeURIComponent(p.src.split('/').pop() ?? '')
  const toggle = (m: MediaFile): void => {
    if (current === m.file && !p.paused) p.pause()
    else {
      if (current !== m.file) p.src = mediaUrl(m.file)
      void p.play()
    }
  }
  const list = files.filter((m) => m.name.toLowerCase().includes(q.toLowerCase()))
  return (
    <div className="m-scroll">
      <div className="m-audiobar">
        <Volume2 size={15} />
        <input type="range" min={0} max={1} step={0.05} value={p.volume} onChange={(e) => { p.volume = +e.target.value }} title="Volume" />
        <label className="m-check"><input type="checkbox" checked={p.loop} onChange={(e) => { p.loop = e.target.checked }} /> Repeat</label>
        <button className="btn sm" disabled={p.paused} onClick={() => p.pause()}><Square size={12} /> Stop</button>
      </div>
      {list.map((m) => {
        const playing = current === m.file && !p.paused
        return (
          <div key={m.id} className={`m-audio ${playing ? 'on' : ''}`} onClick={() => toggle(m)}>
            <span className="m-audio-btn">{playing ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" />}</span>
            <span className="m-audio-name"><b>{m.name}</b><small>{playing ? 'Playing…' : m.file.split('.').pop()?.toUpperCase()}</small></span>
            <button className="m-audio-del" title="Remove" onClick={(e) => { e.stopPropagation(); if (window.confirm(`Remove “${m.name}”?`)) { if (current === m.file) p.pause(); useApp.getState().removeMedia(m.id) } }}>
              <Trash2 size={14} />
            </button>
          </div>
        )
      })}
      {!list.length && (
        <Empty icon={<Music size={30} />} title="No audio yet" text="Import MP3, WAV, OGG or M4A files. They play from this computer's speakers, not the projector." />
      )}
    </div>
  )
}

function Empty({ icon, title, text, action }: { icon: React.ReactNode; title: string; text: string; action?: React.ReactNode }) {
  return (
    <div className="m-empty">
      {icon}
      <b>{title}</b>
      <span>{text}</span>
      {action}
    </div>
  )
}

const Card = memo(function Card({ bg, theme, selected, inUse, isLogo, onPick, onUse }: {
  bg: Background
  theme: Theme
  selected: boolean
  inUse: boolean
  isLogo: boolean
  onPick: (id: string) => void
  onUse: (id: string) => void
}) {
  return (
    <button className={`m-card ${selected ? 'sel' : ''} ${inUse ? 'use' : ''}`} onClick={() => onPick(bg.id)} onDoubleClick={() => onUse(bg.id)} title="Click to choose, double-click to use everywhere">
      <span className="m-thumb">
        <Thumb slide={null} mode="show" theme={theme} background={bg} />
        {bg.kind === 'video' && <i className="m-badge"><Film size={11} /> Video</i>}
        {bg.kind === 'live' && <i className="m-badge"><Radio size={11} /> Live</i>}
        {bg.kind !== 'video' && bg.kind !== 'live' && bg.animated && <i className="m-badge"><Sparkles size={11} /> Motion</i>}
        {isLogo && <i className="m-badge logo">Logo</i>}
        {inUse && <i className="m-inuse"><Check size={12} /></i>}
      </span>
      <span className="m-name">{bg.name}</span>
    </button>
  )
})

function Detail({ bg, onClose }: { bg: Background; onClose: () => void }) {
  const a = useApp.getState
  const bgId = useApp((s) => s.bgId)
  const logoId = useApp((s) => s.logoId)
  const selectedId = useApp((s) => s.selectedId)
  const item = useApp((s) => s.schedule.find((i) => i.id === s.selectedId))
  const look = useLook(selectedId)
  const mediaId = bg.file ? bg.id.replace('media:', '') : null
  const media = useApp((s) => s.media.find((m) => m.id === mediaId))
  const usedAll = bgId === bg.id
  const usedItem = item?.bgId === bg.id
  const isLogo = logoId === bg.id
  const usedBy = useApp((s) => s.schedule.filter((i) => i.bgId === bg.id).length)
  const kind = bg.file ? (bg.kind === 'video' ? 'Video' : bg.kind === 'live' ? 'Live feed' : 'Image') : bg.animated ? 'Animated background' : 'Built-in background'
  return (
    <div className="m-detail">
      <div className="m-detail-top">
        <span className="m-detail-thumb"><Thumb slide={null} mode="show" theme={look.theme} background={bg} /></span>
        <div className="m-detail-info">
          <b title={bg.name}>{bg.name}</b>
          <small>{kind}{bg.file ? ` · ${usedBy ? `used by ${usedBy} item${usedBy > 1 ? 's' : ''}` : usedAll || isLogo ? 'in use' : 'not used in this service'}` : ''}</small>
          <button className="m-x" onClick={onClose} title="Close">×</button>
        </div>
      </div>
      <button className={`btn big ${usedAll ? 'done' : 'primary'}`} onClick={() => a().setBackground(bg.id)}>
        {usedAll ? <><Check size={15} /> In use for the whole service</> : 'Use for the whole service'}
      </button>
      {mediaId && (
        <button className="btn primary" onClick={() => a().addMediaItem(mediaId)} title="Adds it to the service as its own item. It plays full screen when you go live.">
          {bg.kind === 'live' ? 'Add live feed to the service' : bg.kind === 'video' ? 'Add video to the service' : 'Show this picture as a service item'}
        </button>
      )}
      <div className="m-detail-row">
        <button className={`btn grow ${usedItem ? 'done' : ''}`} disabled={!item} onClick={() => item && a().setItemBackground(item.id, usedItem ? null : bg.id)} title={item ? 'Use it for just the selected service item' : 'Select an item in the service first'}>
          {usedItem ? 'This item ✓' : 'Only this item'}
        </button>
        {mediaId && bg.kind !== 'live' && (
          <button className={`btn grow ${isLogo ? 'done' : ''}`} onClick={() => a().setLogo(isLogo ? null : bg.id)} title="Show this on screen when you press Logo">
            {isLogo ? 'Logo screen ✓' : 'Use as Logo'}
          </button>
        )}
      </div>
      {mediaId && bg.kind === 'image' && (
        <div className="m-seg" role="group" aria-label="How the picture fits">
          <button className={media?.fit !== 'fill' ? 'on' : ''} onClick={() => a().setMediaFit(mediaId, 'fit')}>Whole picture</button>
          <button className={media?.fit === 'fill' ? 'on' : ''} onClick={() => a().setMediaFit(mediaId, 'fill')}>Fill screen</button>
        </div>
      )}
      {mediaId && (
        <button className="m-remove" onClick={() => { if (window.confirm(`Remove “${bg.name}” from Magnify?`)) { a().removeMedia(mediaId); onClose() } }}>
          <Trash2 size={13} /> Remove from Magnify
        </button>
      )}
    </div>
  )
}

export function BackgroundsPanel() {
  const [tab, setTab] = useState<Tab>('all')
  const [q, setQ] = useState('')
  const [sel, setSel] = useState<string | null>(null)
  const media = useApp((s) => s.media)
  const bgId = useApp((s) => s.bgId)
  const logoId = useApp((s) => s.logoId)
  const a = useApp.getState
  const look = useLook(useApp((s) => s.selectedId))
  const bgs = useMemo(() => allBackgrounds(media), [media])
  const count = (k: MediaFile['kind']): number => media.filter((m) => m.kind === k).length
  const counts: Record<Tab, number> = { all: bgs.length, builtin: bgs.filter((b) => !b.file).length, image: count('image'), video: count('video'), audio: count('audio'), live: count('live') }
  const shown = useMemo(
    () =>
      [...bgs].sort((x, y) => Number(!!y.file) - Number(!!x.file)).filter((b) => {
        if (q.trim() && !b.name.toLowerCase().includes(q.trim().toLowerCase())) return false
        if (tab === 'builtin') return !b.file
        if (tab === 'image') return !!b.file && b.kind === 'image'
        if (tab === 'video') return !!b.file && b.kind === 'video'
        if (tab === 'live') return b.kind === 'live'
        return true
      }),
    [bgs, tab, q]
  )
  const selected = bgs.find((b) => b.id === sel) ?? null
  const logo = bgs.find((b) => b.id === logoId)
  const importBtn = (
    <button className="btn primary" onClick={() => a().importMedia()}><Upload size={14} /> Import pictures, videos or audio</button>
  )
  return (
    <div className="media2">
      <div className="panel-head">
        <h3>Media</h3>
        <button className="btn sm primary" onClick={() => a().importMedia()}><Upload size={14} /> Import</button>
      </div>
      <div className="m-search">
        <Search size={14} />
        <input placeholder="Search your media…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="m-tabs">
        {TABS.map((t) => (
          <button key={t.id} className={tab === t.id ? 'on' : ''} onClick={() => { setTab(t.id); setSel(null) }}>
            <t.icon size={14} />
            <span>{t.label}</span>
            {t.id !== 'all' && t.id !== 'builtin' && counts[t.id] > 0 && <em>{counts[t.id]}</em>}
          </button>
        ))}
      </div>
      {logo && (
        <div className="m-logo-note">
          Logo screen: <b>{logo.name}</b>
          <button onClick={() => a().setLogo(null)}>Reset</button>
        </div>
      )}
      {tab === 'audio' ? (
        <AudioList files={media.filter((m) => m.kind === 'audio')} q={q} />
      ) : (
        <>
          <div className="m-scroll">
            {tab === 'live' && <LiveSources />}
            <div className="m-grid">
              {(tab === 'all' || tab === 'builtin') && !q.trim() && (
                <button className={`m-card ${bgId === null ? 'use' : ''}`} onClick={() => { a().setBackground(null); setSel(null) }}>
                  <span className="m-thumb auto"><span>Follow the theme</span>{bgId === null && <i className="m-inuse"><Check size={12} /></i>}</span>
                  <span className="m-name">Theme default</span>
                </button>
              )}
              {shown.map((bg) => (
                <Card
                  key={bg.id}
                  bg={bg}
                  theme={look.theme}
                  selected={sel === bg.id}
                  inUse={bgId === bg.id}
                  isLogo={logoId === bg.id}
                  onPick={setSel}
                  onUse={(id) => a().setBackground(id)}
                />
              ))}
            </div>
            {!shown.length && (
              q.trim() ? (
                <Empty icon={<Search size={30} />} title="Nothing found" text={`No media matches “${q}”.`} />
              ) : tab === 'image' || tab === 'video' ? (
                <Empty icon={tab === 'image' ? <ImageIcon size={30} /> : <Film size={30} />} title={tab === 'image' ? 'No pictures yet' : 'No videos yet'} text={tab === 'video' ? 'MP4, WebM or MOV. Videos play behind your text, and you get play, pause and a timeline.' : 'JPG, PNG, WebP or GIF. Portrait pictures are shown whole, not cropped.'} action={importBtn} />
              ) : null
            )}
          </div>
          {selected ? <Detail bg={selected} onClose={() => setSel(null)} /> : (
            <div className="m-hint">Pick a picture or video to see what you can do with it.</div>
          )}
        </>
      )}
    </div>
  )
}
