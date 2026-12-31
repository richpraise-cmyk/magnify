import { useMemo, useState } from 'react'
import { parseSong } from '@shared/lyrics'
import type { Song } from '@shared/types'
import { newSongId, useApp } from '../store'

export function SongEditor({ inline = false }: { inline?: boolean }) {
  const editing = useApp((s) => s.editingSong)
  const existing = useApp((s) => s.songs.find((x) => x.id === editing))
  const [song, setSong] = useState<Song>(
    existing ?? { id: newSongId(), title: '', author: '', order: '', text: '[Verse 1]\n\n[Chorus]\n' }
  )
  const sections = useMemo(() => parseSong(song.text), [song.text])
  const a = useApp.getState
  const close = () => a().setUi({ editingSong: null })

  const body = (
    <>
        <h3>{existing ? 'Edit song' : 'New song'}</h3>
        <div className="form-row">
          <label>
            Title
            <input autoFocus value={song.title} onChange={(e) => setSong({ ...song, title: e.target.value })} />
          </label>
          <label>
            Author / CCLI #
            <input value={song.author ?? ''} onChange={(e) => setSong({ ...song, author: e.target.value })} />
          </label>
        </div>
        <label>
          Lyrics <small>(put a [Verse 1] or [Chorus] label on its own line before each section)</small>
          <textarea
            rows={14}
            spellCheck={false}
            value={song.text}
            onChange={(e) => setSong({ ...song, text: e.target.value })}
          />
        </label>
        <label>
          Arrangement <small>(optional, e.g. “Verse 1, Chorus, Verse 2, Chorus”. Sections can repeat.)</small>
          <input value={song.order ?? ''} onChange={(e) => setSong({ ...song, order: e.target.value })} />
        </label>
        <div className="chips">
          {sections.map((s, i) => (
            <button
              key={i}
              className="chip"
              title="Click to append to the arrangement"
              onClick={() =>
                setSong({ ...song, order: [song.order?.trim(), s.label].filter(Boolean).join(', ') })
              }
            >
              {s.label}
            </button>
          ))}
        </div>
        <div className="drawer-actions">
          {existing && (
            <button
              className="btn danger"
              onClick={() => {
                if (confirm(`Delete “${existing.title}”?`)) {
                  a().deleteSong(existing.id)
                  close()
                }
              }}
            >
              Delete
            </button>
          )}
          <span className="spacer" />
          <button className="btn" onClick={close}>Cancel</button>
          <button
            className="btn primary"
            disabled={!song.title.trim() || !sections.length}
            onClick={() => {
              a().saveSong({ ...song, title: song.title.trim() })
              close()
              a().notify('Song saved')
            }}
          >
            Save
          </button>
        </div>
    </>
  )
  return inline ? (
    <div className="drawer inline-editor">{body}</div>
  ) : (
    <div className="drawer-backdrop" onMouseDown={close}>
      <div className="drawer" onMouseDown={(e) => e.stopPropagation()}>{body}</div>
    </div>
  )
}
