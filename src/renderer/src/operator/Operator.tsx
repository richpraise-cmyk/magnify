import { useEffect } from 'react'
import { useApp } from '../store'
import { Schedule } from './Schedule'
import { Center } from './Center'
import { Dock } from './Dock'
import { CommandPalette } from './CommandPalette'
import { SongEditor } from './SongEditor'
import { ThemeEditor } from './ThemeEditor'
import { BrandContext } from '../brand/Logo'
import { StatusBar } from './StatusBar'
import { BibleStore } from './BibleStore'
import { ImportReport } from './ImportReport'
import { Help } from './Help'
import { Welcome } from './Welcome'
import { TopBar } from './TopBar'
import { SoundCheck } from './SoundCheck'
import { PageView } from './Pages'

export function Operator() {
  const ready = useApp((s) => s.ready)
  const toast = useApp((s) => s.toast)
  const paletteOpen = useApp((s) => s.paletteOpen)
  const editing = useApp((s) => s.editingSong)
  const editingTheme = useApp((s) => s.editingTheme)
  const helpOpen = useApp((s) => s.helpOpen)
  const welcomeOpen = useApp((s) => s.welcomeOpen)
  const scOpen = useApp((s) => s.soundCheckOpen)
  const page = useApp((s) => s.page)

  // Editing a song from another page opens it in the Library page.
  useEffect(() => {
    if (editing && page !== 'operate' && page !== 'library') useApp.getState().setUi({ page: 'library' })
  }, [editing, page])

  // Start-up: load saved data and subscribe to messages from the main process.
  useEffect(() => {
    useApp.getState().init()
    const api = window.lumina
    const offs = [
      api.onMenu((m) => {
        const a = useApp.getState()
        if (m === 'about' || m === 'settings') a.setUi({ page: 'settings' })
        else if (m === 'welcome') a.setUi({ welcomeOpen: true })
        else if (m === 'help') a.setUi({ helpOpen: true })
      }),
      api.onOutputState((o) => useApp.getState().setUi({ outputs: o })),
      api.onLibraryChanged(() => void useApp.getState().refreshBibles()),
      api.onDisplaysChanged(async () => useApp.getState().setUi({ displays: await api.getDisplays() })),
      // Commands from the phone remote
      api.onRemoteCommand((c) => {
        const a = useApp.getState()
        if (c.cmd === 'next') a.next()
        else if (c.cmd === 'prev') a.prev()
        else if (c.cmd === 'show') a.setMode('show')
        else if (c.cmd === 'goto') a.goLive(c.itemId, c.index)
        else a.toggleMode(c.cmd)
      })
    ]
    return () => offs.forEach((f) => f())
  }, [])

  // Keyboard shortcuts. Ignored while typing in a text box (except Ctrl+K and Esc).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const a = useApp.getState()
      const mod = e.ctrlKey || e.metaKey
      const typing = !!(e.target as HTMLElement).closest('input, textarea, select')

      if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        a.setUi({ paletteOpen: !a.paletteOpen })
        return
      }
      if (e.key === 'Escape') {
        a.setUi({ paletteOpen: false, helpOpen: false, welcomeOpen: false, soundCheckOpen: false, bibleStoreOpen: false, editingTheme: null })
        return
      }
      if (typing) return
      // Slide keys only run the screen from the Operate page; elsewhere they could fire by accident.
      if (a.page !== 'operate' && !mod && e.key !== '?') return

      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        e.shiftKey ? a.redo() : a.undo()
      } else if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault()
        a.redo()
      } else if (mod) {
        return
      } else if (e.key === '?') {
        a.setUi({ helpOpen: !a.helpOpen })
      } else if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown') {
        e.preventDefault()
        a.next()
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault()
        a.prev()
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault()
        const n = a.selectedId ? a.slidesFor(a.selectedId).length : 0
        const i = a.previewIndex + (e.key === 'ArrowDown' ? 1 : -1)
        if (i >= 0 && i < n) a.setPreviewIndex(i)
      } else if (e.key === 'Enter') {
        if (a.selectedId) a.goLive(a.selectedId, a.previewIndex)
      } else if (e.key === ']' || e.key === '[') {
        // next / previous verse of the scripture that is on screen (or selected)
        const id = a.live && a.schedule.find((i) => i.id === a.live!.itemId)?.type === 'scripture' ? a.live.itemId : a.selectedId
        if (id) void a.stepVerse(id, e.key === ']' ? 1 : -1)
      } else if (e.key.toLowerCase() === 'b') a.toggleMode('black')
      else if (e.key.toLowerCase() === 'c') a.toggleMode('clear')
      else if (e.key.toLowerCase() === 'l') a.toggleMode('logo')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const brand = useApp((s) => s.brand)
  if (!ready) return <div className="loading">Loading…</div>

  return (
    <BrandContext.Provider value={brand}>
    <div className="app">
      <TopBar />
      {page === 'operate' ? (
        <main className="layout">
          <Schedule />
          <Center />
          <Dock />
        </main>
      ) : (
        <main className="pagehost"><PageView page={page} /></main>
      )}
      {paletteOpen && <CommandPalette />}
      {editing && page === 'operate' && <SongEditor />}
      {editingTheme && <ThemeEditor />}
      {helpOpen && <Help />}
      {welcomeOpen && <Welcome />}
      {scOpen && <SoundCheck />}
      <ImportReport />
      <BibleStore />
      {toast && <div className="toast">{toast}</div>}
      <StatusBar />
    </div>
    </BrandContext.Provider>
  )
}
