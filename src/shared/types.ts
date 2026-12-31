// Shared types: the "vocabulary" every part of the app agrees on.

export type SlideKind = 'song' | 'scripture' | 'text' | 'media'

/** One screenful of content. */
export interface Slide {
  id: string
  kind: SlideKind
  label: string // e.g. "Verse 1", "Chorus", "John 3:16"
  lines: string[]
  reference?: string // scripture reference shown under the text
  notes?: string
}

/** What the audience sees right now:
 *  show  = the slide text
 *  clear = background only (text hidden)
 *  black = pure black screen
 *  logo  = logo screen */
export type OutputMode = 'show' | 'clear' | 'black' | 'logo'

// ───────────── Look & feel ─────────────

export type ShadowStyle = 'none' | 'soft' | 'strong' | 'outline'
export type TextAnim = 'none' | 'fade' | 'rise' | 'zoom'

/** How text looks. (What is BEHIND the text is a Background.) */
export interface Theme {
  id: string
  name: string
  builtin?: boolean
  font: string // CSS font-family
  weight: number
  italic: boolean
  color: string
  align: 'left' | 'center' | 'right'
  vAlign: 'top' | 'center' | 'bottom'
  maxFontPx: number // largest allowed size on the 1920x1080 canvas
  lineHeight: number
  letterSpacing: number // in em
  shadow: ShadowStyle
  uppercase: boolean
  bar: boolean // dark bar behind text (lower thirds)
  padX: number
  padY: number
  /** Nudge the whole text block, in pixels on the 1920x1080 screen. */
  offsetX?: number
  offsetY?: number
  /** Where a scripture reference or song credit goes: under the text, or pinned to the top / bottom edge. */
  refPlace?: 'attached' | 'top' | 'bottom'
  refAlign?: 'left' | 'center' | 'right'
  refScale?: number // percent of the normal size
  anim: TextAnim
  defaultBg: string // id of the Background used when nothing else is chosen
}

/** A live video feed: camera / capture card / vision mixer, a screen or window, or a network stream. */
export interface LiveSource {
  type: 'camera' | 'screen' | 'stream'
  deviceId?: string // camera: which device
  audio?: boolean // camera/stream: let its sound play on the output
  audioDeviceId?: string
  sourceId?: string // screen: desktopCapturer id (changes between runs, so we also keep the label)
  label?: string
  url?: string // stream: .m3u8 (HLS) or a direct mp4/webm link
  mirror?: boolean
}

export interface Background {
  id: string
  name: string
  kind: 'css' | 'image' | 'video' | 'live'
  source?: LiveSource
  css?: string // for kind 'css': any CSS `background` value
  className?: string // for animated CSS backgrounds (see styles.css)
  url?: string // for image/video
  animated?: boolean
  builtin?: boolean
  file?: string // media file name (user imports)
  fit?: 'fit' | 'fill' // images: show the whole picture (default) or fill the screen and crop
}

/** A file the user imported (stored in the app's media folder). */
export interface MediaFile {
  id: string
  name: string
  kind: 'image' | 'video' | 'audio' | 'live'
  file: string
  fit?: 'fit' | 'fill'
  source?: LiveSource
}

/** What the stage (confidence) monitor shows. The operator controls this; it never reaches the audience. */
export interface StageConfig {
  showCurrent: boolean
  showNext: boolean
  showClock: boolean
  showStopwatch: boolean
  showTimer: boolean
  showStatus: boolean
  showAlert: boolean
  textScale: number // percent, 60-140
  message: string // private note to the speaker, empty = none
  messageColor: 'amber' | 'red' | 'green' | 'blue' | 'white'
  messageFlash: number // times to flash when sent, 0 = steady
  messageRev: number // bumps on every send so the flash replays
}
export const DEFAULT_STAGE: StageConfig = {
  showCurrent: true, showNext: true, showClock: true, showStopwatch: true, showTimer: true,
  showStatus: true, showAlert: true, textScale: 100, message: '', messageColor: 'amber', messageFlash: 3, messageRev: 0
}

/** Which overlays reach the audience's screen. The stage monitor has its own switches (StageConfig). */
export interface AudienceConfig {
  showTimer: boolean
  showAlert: boolean
}
export const DEFAULT_AUDIENCE: AudienceConfig = { showTimer: false, showAlert: true }

/** Playback control for a video background. Every screen follows the same wall-clock formula,
 *  so the preview, the projector and a browser source stay together without streaming frames. */
export interface VideoControl {
  playing: boolean
  pos: number // seconds into the clip at the moment `at`
  at: number // epoch ms when `pos` was true
  loop: boolean
  muted: boolean
  volume: number // 0..1
  hideText: boolean // show only the video
  rev: number // bumps on every operator action (play, pause, seek...) so screens re-sync
}
export const DEFAULT_VIDEO: VideoControl = {
  playing: true, pos: 0, at: 0, loop: true, muted: true, volume: 1, hideText: false, rev: 0
}
/** Where the clip should be right now. */
export function videoPos(c: VideoControl, duration = 0, now = Date.now()): number {
  if (!c.playing) return c.pos
  const p = c.pos + Math.max(0, now - c.at) / 1000
  if (duration > 0) return c.loop ? p % duration : Math.min(p, duration)
  return p
}

export interface ListenStatus {
  engine: boolean
  engineError?: string
  models: { id: ListenModelId; name: string; note: string; sizeMB: number; ready: boolean }[]
  running: boolean
}
export interface QuoteMatch {
  /** how many of the spoken words matched (more words = stronger evidence) */
  matched?: number
  /** the Bible whose wording matched best */
  bible?: string
  book: string
  chapter: number
  verse: number
  text: string
  score: number
}

export interface TimerState {
  label: string
  endsAt: number // epoch milliseconds
}

/** The single source of truth the main process relays to every output window.
 *  It carries fully resolved looks, so output windows never need any lookups. */
export interface LiveState {
  slide: Slide | null
  next: Slide | null
  mode: OutputMode
  theme: Theme
  background: Background
  transitionMs: number
  alert: string | null
  timer: TimerState | null
  brand?: string
  stage?: StageConfig
  audience?: AudienceConfig
  video?: VideoControl
  /** custom picture/video for the Logo screen (null = the brand logo) */
  logo?: Background | null
  seq: number
}

// ───────────── Content ─────────────

export interface Song {
  id: string
  title: string
  author?: string
  /** Lyrics with section markers on their own line, e.g. [Verse 1] / [Chorus] */
  text: string
  /** Optional arrangement, e.g. "Verse 1, Chorus, Verse 2, Chorus" */
  order?: string
}

export interface ScheduleItem {
  id: string
  type: SlideKind
  title: string
  songId?: string
  /** 0 = whole section per slide, otherwise N lines per slide */
  linesPerSlide: number
  scripture?: { reference: string; verses: { n: number; text: string }[]; translation?: string; bibleId?: string }
  text?: string // for 'text' items; blank line = new slide
  themeId?: string // override the default theme for this item only
  bgId?: string // override the background for this item only
  /** planned time on screen, in minutes (used by Sound check and the service report) */
  minutes?: number
  /** auto-advance (and loop) the slides of this item every N seconds, for announcements and pre-service loops */
  loopSeconds?: number
  /** media items: what happens when the clip finishes */
  afterVideo?: 'videos' | 'next' | 'hold'
}

export interface DisplayInfo {
  id: number
  label: string
  width: number
  height: number
  primary: boolean
}

export interface OutputState {
  output: boolean
  stage: boolean
  output2?: boolean
}

export type RemoteCommand =
  | { cmd: 'next' | 'prev' | 'clear' | 'black' | 'logo' | 'show' }
  | { cmd: 'goto'; itemId: string; index: number }

/** What the phone remote displays. */
export interface ServiceTemplate {
  id: string
  name: string
  items: ScheduleItem[]
}

export type ListenModelId = 'standard' | 'small' | 'accent' | 'accent-lite'

export interface RemoteSnapshot {
  itemId: string | null
  title: string
  slides: { id: string; label: string; text: string }[]
  liveIndex: number
  /** what the next Next-press will show (may be the first slide of the next item) */
  next?: { title: string; label: string; text: string } | null
  mode: OutputMode
  schedule: { id: string; title: string; type: SlideKind }[]
}

export interface RemoteInfo {
  url: string
  qr: string // data URL
  outUrl: string // browser source address for OBS / vMix
  outAlphaUrl: string // same, transparent background
}

/** Everything the UI may ask the main process to do. Implemented in preload. */
export interface LuminaApi {
  getDisplays(): Promise<DisplayInfo[]>
  openOutput(displayId: number | null): Promise<void>
  closeOutput(): Promise<void>
  openOutput2(displayId: number | null): Promise<void>
  closeOutput2(): Promise<void>
  openStage(displayId: number | null): Promise<void>
  closeStage(): Promise<void>
  getOutputState(): Promise<OutputState>
  onOutputState(cb: (s: OutputState) => void): () => void
  onDisplaysChanged(cb: () => void): () => void
  onLibraryChanged(cb: () => void): () => void
  // Listening for scripture (offline speech recognition)
  listenStatus(): Promise<ListenStatus>
  listenDownload(model: ListenModelId): Promise<{ ok: boolean; error?: string }>
  onListenProgress(cb: (p: { id: string; pct: number }) => void): () => void
  listenStart(model: ListenModelId): Promise<{ ok: boolean; error?: string }>
  listenStop(): Promise<void>
  /** mono 16 kHz microphone samples */
  listenAudio(samples: Float32Array): void
  onListenText(cb: (t: { text: string; final: boolean }) => void): () => void
  bibleQuote(bibleId: string, spoken: string, hint?: { book: string; chapter: number; verse: number }): Promise<QuoteMatch[]>
  bibleSearchAll(q: string, limit?: number): Promise<(VerseHit & { bible: string })[]>
  reportOutput(kind: 'blank', seq: number): void

  setLive(state: LiveState): void
  getLive(): Promise<LiveState>
  onLive(cb: (s: LiveState) => void): () => void

  storeGet<T>(key: string): Promise<T | null>
  storeSet(key: string, value: unknown): Promise<void>

  songsList(): Promise<Song[]>
  songsSave(song: Song): Promise<void>
  songsDelete(id: string): Promise<void>
  songsSearch(query: string, limit?: number): Promise<Song[]>
  songsImport(): Promise<ImportReport>
  songsImportEw(): Promise<ImportReport>
  songsExport(): Promise<string | null>
  backupStatus(): Promise<{ folder: string | null; last: number | null }>
  backupChoose(): Promise<{ ok: boolean; file?: string; error?: string } | null>
  backupOff(): Promise<void>
  backupRun(): Promise<{ ok: boolean; file?: string; error?: string }>
  backupRestore(): Promise<{ ok: boolean; message: string }>
  bibleList(): Promise<BibleInfo[]>
  bibleLookup(bibleId: string, ref: { book: string; chapter: number; start?: number; end?: number }): Promise<Verse[]>
  bibleSearch(bibleId: string, query: string, limit?: number): Promise<VerseHit[]>
  bibleImport(): Promise<ImportReport & { bible?: BibleInfo }>
  bibleDownload(urlOrId: string, name?: string): Promise<ImportReport & { bible?: BibleInfo }>
  bibleDelete(id: string): Promise<void>

  importMedia(): Promise<MediaFile[]>
  deleteMedia(file: string): Promise<void>
  missingMedia(files: string[]): Promise<string[]>
  dataInfo(): Promise<{ dir: string; bibles: string[] }>
  dataOpen(): Promise<void>
  dataRecoverBibles(): Promise<{ ok: boolean; message: string }>
  listenKeyGet(): Promise<string>
  listenKeySet(key: string): Promise<void>
  listenKeyTest(key: string): Promise<{ ok: boolean; error?: string }>
  liveScreens(): Promise<{ id: string; name: string; kind: 'screen' | 'window'; thumb: string }[]>

  pushSnapshot(s: RemoteSnapshot): void
  appInfo(): Promise<import('./app').AppInfo>
  openExternal(url: string): Promise<void>
  copyText(text: string): Promise<void>
  showLog(): Promise<void>
  logTail(): Promise<string>
  askCamera(): Promise<boolean>
  onMenu(cb: (action: string) => void): () => void
  onRemoteCommand(cb: (c: RemoteCommand) => void): () => void
  getRemoteInfo(): Promise<RemoteInfo | null>
}

// ───────────── Library (database) ─────────────

export interface BibleInfo {
  id: string
  name: string
  verses: number
}
export interface Verse {
  n: number
  text: string
}
export interface VerseHit {
  book: string
  chapter: number
  verse: number
  text: string
}
export interface ImportReport {
  imported: number
  skipped: number // duplicates
  failed: string[]
  message: string
  report?: string // longer, copyable details (shown in a window)
}
