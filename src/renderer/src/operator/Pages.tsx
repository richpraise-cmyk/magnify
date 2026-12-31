import { AboutPanel } from './About'
import { Plus, Download, Upload } from 'lucide-react'
import { useApp, type Page } from '../store'
import { SongsPanel } from './Dock'
import { SongEditor } from './SongEditor'
import { ThemesPanel } from './Look'
import { BackgroundsPanel } from './MediaPanel'
import { ReportBody } from './SoundCheck'
import { OutputPanel, StagePanel, RemotePanel, BrandPanel } from './TopBar'
import { ListenPanel } from './Listen'
import { BackupPanel, DataPanel } from './Backup'

function Head({ title, note, children }: { title: string; note?: string; children?: React.ReactNode }) {
  return (
    <div className="page-head">
      <div>
        <h2>{title}</h2>
        {note && <p>{note}</p>}
      </div>
      <span className="spacer" />
      {children}
    </div>
  )
}

function LibraryPage() {
  const editing = useApp((s) => s.editingSong)
  const a = useApp.getState
  return (
    <div className="page">
      <Head title="Library" note="Every song you own. Pick one to edit its words, or add it to the service.">
        <button className="btn" onClick={() => a().importSongs()}><Upload size={14} /> Import songs</button>
        <button className="btn" onClick={() => a().importEasyWorship()}><Upload size={14} /> Import EasyWorship folder</button>
        <button className="btn" onClick={() => a().exportSongs()}><Download size={14} /> Back up songs</button>
        <button className="btn primary" onClick={() => a().setUi({ editingSong: 'new' })}><Plus size={14} /> New song</button>
      </Head>
      <div className="page-split">
        <section className="page-card songs-col"><SongsPanel /></section>
        <section className="page-card">
          {editing ? <SongEditor key={editing} inline /> : <p className="page-empty">Choose a song on the left, or press <b>New song</b>.</p>}
        </section>
      </div>
    </div>
  )
}

function ThemesPage() {
  return (
    <div className="page">
      <Head title="Themes" note="A theme sets the font, size, colour and animation of your words. Click one to use it for the whole service." />
      <section className="page-card page-scroll themes-page"><ThemesPanel /></section>
    </div>
  )
}

function MediaPage() {
  return (
    <div className="page">
      <Head title="Media" note="Pictures, videos and audio. Pick a background, or use any file as your logo screen." />
      <section className="page-card media-page"><BackgroundsPanel /></section>
    </div>
  )
}

function ReportsPage() {
  return (
    <div className="page">
      <Head title="Reports" note="How the service ran: time per item, and chapters for your recording." />
      <section className="page-card page-scroll"><ReportBody /></section>
    </div>
  )
}

function OutputsPage() {
  return (
    <div className="page">
      <Head title="Outputs" note="Choose which screen shows what. Settings are remembered next time." />
      <div className="page-grid">
        <section className="page-card"><OutputPanel /></section>
        <section className="page-card"><StagePanel /></section>
        <section className="page-card">
          <div className="pop-body">
            <h4>Video connections</h4>
            <p className="muted"><b>Inputs that work now:</b> webcams, USB capture cards and vision mixers that appear as a camera, a screen or window of this computer, and network streams (HLS .m3u8 or direct mp4/webm links). Add them in Media → Live.</p>
            <p className="muted"><b>Outputs that work now:</b> the main screen, a second screen, the stage monitor, and a browser source for OBS or vMix (normal or transparent). With OBS and its NDI plugin, or vMix, that browser source can go out as NDI, SDI, RTMP or a recording.</p>
            <p className="muted"><b>Not built in yet:</b> direct NDI or SDI card input and output. These need the maker's driver kit and real hardware to test, so for now use the bridge above.</p>
          </div>
        </section>
      </div>
    </div>
  )
}

function SettingsPage() {
  return (
    <div className="page">
      <Head title="Settings" note="Look, backup, phone remote and voice listening." />
      <div className="page-grid">
        <section className="page-card"><BrandPanel /></section>
        <section className="page-card"><BackupPanel /></section>
        <section className="page-card"><DataPanel /></section>
        <section className="page-card"><RemotePanel /></section>
        <section className="page-card"><ListenPanel /></section>
        <section className="page-card"><AboutPanel /></section>
      </div>
    </div>
  )
}

export function PageView({ page }: { page: Exclude<Page, 'operate'> }) {
  return { library: <LibraryPage />, themes: <ThemesPage />, media: <MediaPage />, reports: <ReportsPage />, outputs: <OutputsPage />, settings: <SettingsPage /> }[page]
}
