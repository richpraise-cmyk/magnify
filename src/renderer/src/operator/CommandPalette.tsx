import { useEffect, useRef, useState } from 'react'
import { formatRef, parseReference, type ParsedRef } from '@shared/bible'
import { useApp } from '../store'
import { useAsync } from '../hooks'

// Ctrl+K: one box for everything. Type a song title, a lyric line, a reference ("jn 3:16"),
// or a word from a verse. Enter = add to schedule. Shift+Enter = add AND put it on screen.
// This is the "speaker goes off-script" tool: three keystrokes from thought to screen.

type Result =
  | { kind: 'song'; id: string; title: string; sub: string }
  | { kind: 'scripture'; ref: ParsedRef; title: string; sub: string }

export function CommandPalette() {
  const [q, setQ] = useState('')
  const [i, setI] = useState(0)
  const songs = useApp((s) => s.songs)
  const bibleId = useApp((s) => s.bibleId)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => input.current?.focus(), [])

  // Everything is looked up in the database (ranked full-text search); stale answers are ignored.
  const results = useAsync<Result[]>(
    async () => {
      if (!q.trim()) return []
      const api = window.lumina
      const out: Result[] = []
      const ref = parseReference(q)
      if (ref) {
        const verses = await api.bibleLookup(bibleId, ref)
        if (verses.length) {
          out.push({
            kind: 'scripture', ref, title: formatRef(ref),
            sub: verses.map((v) => v.text).join(' ').slice(0, 140)
          })
        }
      }
      for (const s of await api.songsSearch(q, 6)) {
        const first = s.text.split('\n').find((l) => l.trim() && !l.startsWith('['))
        out.push({ kind: 'song', id: s.id, title: s.title, sub: s.author ?? first ?? '' })
      }
      if (!ref && q.trim().length > 2) {
        for (const h of await api.bibleSearch(bibleId, q, 6)) {
          out.push({
            kind: 'scripture', ref: { book: h.book, chapter: h.chapter, start: h.verse },
            title: `${h.book} ${h.chapter}:${h.verse}`, sub: h.text.slice(0, 140)
          })
        }
      }
      return out
    },
    [q, songs, bibleId],
    70,
    []
  )

  useEffect(() => setI(0), [q])

  const choose = (r: Result | undefined, goLive: boolean) => {
    if (!r) return
    const a = useApp.getState()
    if (r.kind === 'song') a.addSongItem(r.id, goLive)
    else a.addScriptureItem(r.ref, goLive)
    a.setUi({ paletteOpen: false })
    if (goLive) a.notify(`Live: ${r.title}`)
  }

  return (
    <div className="palette-backdrop" onMouseDown={() => useApp.getState().setUi({ paletteOpen: false })}>
      <div className="palette" onMouseDown={(e) => e.stopPropagation()}>
        <input
          ref={input}
          value={q}
          placeholder="Song title, lyric line, or scripture (e.g. ps 23, john 3:16)…"
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault()
              setI((n) => Math.min(n + 1, results.length - 1))
            } else if (e.key === 'ArrowUp') {
              e.preventDefault()
              setI((n) => Math.max(n - 1, 0))
            } else if (e.key === 'Enter') {
              e.preventDefault()
              choose(results[i], e.shiftKey || e.ctrlKey || e.metaKey)
            }
          }}
        />
        <div className="palette-list">
          {results.map((r, n) => (
            <div
              key={n}
              className={`palette-row ${n === i ? 'active' : ''}`}
              onMouseEnter={() => setI(n)}
              onClick={() => choose(r, false)}
            >
              <span className="tag">{r.kind === 'song' ? 'Song' : 'Scripture'}</span>
              <span className="p-title">{r.title}</span>
              <span className="p-sub">{r.sub}</span>
            </div>
          ))}
          {q && !results.length && <div className="empty">No matches.</div>}
          {!q && <div className="empty">Start typing…</div>}
        </div>
        <div className="palette-foot">
          <span><kbd>↑</kbd><kbd>↓</kbd> choose</span>
          <span><kbd>Enter</kbd> add to schedule</span>
          <span><kbd>Shift</kbd>+<kbd>Enter</kbd> add &amp; go live</span>
          <span><kbd>Esc</kbd> close</span>
        </div>
      </div>
    </div>
  )
}
