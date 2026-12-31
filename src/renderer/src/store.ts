import { DEFAULT_BRAND, brandOf, type BrandId } from '@shared/brands'
import { create } from 'zustand'
import { useMemo } from 'react'
import type {
  BibleInfo,
  Background,
  DisplayInfo,
  MediaFile,
  OutputMode,
  OutputState,
  ScheduleItem,
  Slide,
  Song,
  AudienceConfig,
  StageConfig,
  ServiceTemplate,
  Theme,
  TimerState,
  VideoControl
} from '@shared/types'
import { DEFAULT_AUDIENCE, DEFAULT_STAGE, DEFAULT_VIDEO, videoPos } from '@shared/types'
import { videoBus } from './videoBus'
import type { Detection } from '@shared/spokenRef'
import {
  BUILTIN_BACKGROUNDS,
  BUILTIN_THEMES,
  FALLBACK_BG,
  FALLBACK_THEME,
  mediaToBackground
} from '@shared/themes'
import { slidesOf } from '@shared/lyrics'
import { bibleAbbr, formatRef, parseReference, type ParsedRef } from '@shared/bible'
import { SAMPLE_SONG } from '@shared/sampleData'


const uid = (): string => crypto.randomUUID()

export type DockTab = 'songs' | 'scripture' | 'text' | 'media' | 'overlays'
export type Page = 'operate' | 'library' | 'themes' | 'media' | 'reports' | 'outputs' | 'settings'

type LookSource = { customThemes: Theme[]; media: MediaFile[]; themeId: string; bgId: string | null }

export const allThemes = (custom: Theme[]): Theme[] => [...BUILTIN_THEMES, ...custom]
export const allBackgrounds = (media: MediaFile[]): Background[] => [
  ...BUILTIN_BACKGROUNDS,
  ...media.filter((m) => m.kind !== 'audio').map(mediaToBackground)
]

/** Decide how an item looks: item override > global choice > the theme's own default. */
export function resolveLook(
  s: LookSource,
  item?: Pick<ScheduleItem, 'themeId' | 'bgId'> | null
): { theme: Theme; background: Background } {
  const themes = allThemes(s.customThemes)
  const theme =
    themes.find((t) => t.id === (item?.themeId ?? s.themeId)) ??
    themes.find((t) => t.id === s.themeId) ??
    FALLBACK_THEME
  const bgs = allBackgrounds(s.media)
  const want = item?.bgId ?? s.bgId ?? theme.defaultBg
  const background =
    bgs.find((b) => b.id === want) ?? bgs.find((b) => b.id === theme.defaultBg) ?? FALLBACK_BG
  return { theme, background }
}

/** React hook: the resolved look of one schedule item (or the global look when null). */
export function useLook(itemId: string | null): { theme: Theme; background: Background } {
  const customThemes = useApp((s) => s.customThemes)
  const media = useApp((s) => s.media)
  const themeId = useApp((s) => s.themeId)
  const bgId = useApp((s) => s.bgId)
  const item = useApp((s) => s.schedule.find((i) => i.id === itemId))
  return useMemo(
    () => resolveLook({ customThemes, media, themeId, bgId }, item),
    [customThemes, media, themeId, bgId, item]
  )
}

interface LiveRef {
  itemId: string
  index: number
}

interface AppState {
  ready: boolean
  songs: Song[]
  bibles: BibleInfo[]
  bibleId: string
  schedule: ScheduleItem[]
  past: ScheduleItem[][]
  future: ScheduleItem[][]
  selectedId: string | null
  previewIndex: number
  live: LiveRef | null
  mode: OutputMode
  themeId: string
  bgId: string | null
  customThemes: Theme[]
  media: MediaFile[]
  transitionMs: number
  alert: string | null
  timer: TimerState | null
  seq: number

  // UI
  dockTab: DockTab
  page: Page
  helpOpen: boolean
  welcomeOpen: boolean
  bibleStoreOpen: boolean
  brand: BrandId
  stage: StageConfig
  audience: AudienceConfig
  video: VideoControl
  logoId: string | null
  previewOn: boolean
  /** a scripture heard by the microphone, waiting for the operator to confirm */
  suggestion: { itemId: string; reference: string; heard: string; kind: Detection['kind']; assumed: boolean; pct?: number; alts?: ParsedRef[] } | null
  heard: string
  /** while listening, a preacher reading on verse by verse gets the next verse queued in Preview */
  listenAuto: boolean
  /** weaker guesses from listening, offered as small buttons instead of a full suggestion */
  maybe: { ref: ParsedRef; bibleId?: string; pct: number; at: number }[]
  transcript: { id: number; text: string; final: boolean }[]
  listening: 'off' | 'starting' | 'on'
  listenLog: { at: number; ref: Detection['ref']; heard: string; kind: Detection['kind'] }[]
  importReport: string | null
  editingTheme: string | null
  gridSize: number
  paletteOpen: boolean
  editingSong: string | 'new' | null
  remoteOpen: boolean
  toast: string | null
  templates: ServiceTemplate[]
  serviceMinutes: number
  runLog: { itemId: string; title: string; at: number }[]
  runEnd: number | null
  soundCheckOpen: boolean
  reportOpen: boolean
  displays: DisplayInfo[]
  outputs: OutputState

  init(): Promise<void>
  slidesFor(itemId: string): Slide[]
  select(itemId: string, index?: number): void
  setPreviewIndex(i: number): void
  goLive(itemId: string, index: number): void
  next(): void
  prev(): void
  toggleMode(m: OutputMode): void
  setMode(m: OutputMode): void
  setTheme(id: string): void
  setBackground(id: string | null): void
  setAudience(p: Partial<AudienceConfig>): void
  setLogo(id: string | null): void
  setMediaFit(id: string, fit: 'fit' | 'fill'): void
  setPreviewOn(on: boolean): void
  suggestScripture(d: Detection): Promise<boolean>
  stepVerse(itemId: string, dir: 1 | -1, asPreview?: boolean): Promise<void>
  setScriptureBible(itemId: string, bibleId: string): Promise<void>
  extendVerse(itemId: string): Promise<void>
  dismissSuggestion(): void
  videoDo(p: Partial<Pick<VideoControl, 'loop' | 'muted' | 'volume' | 'hideText'>> & { playing?: boolean; seek?: number }): void
  setItemTheme(itemId: string, themeId: string | null): void
  setItemBackground(itemId: string, bgId: string | null): void
  saveTheme(theme: Theme): void
  deleteTheme(id: string): void
  importMedia(): Promise<void>
  removeMedia(id: string): void
  addLiveSource(name: string, source: import('@shared/types').LiveSource): string
  setTransition(ms: number): void
  showAlert(text: string): void
  hideAlert(): void
  startTimer(seconds: number, label: string): void
  stopTimer(): void

  addSongItem(songId: string, live?: boolean): void
  addScriptureItem(ref: ParsedRef, live?: boolean): Promise<boolean>
  setBible(id: string): void
  setBrand(id: BrandId): void
  setStage(p: Partial<StageConfig>): void
  refreshSongs(): Promise<void>
  refreshBibles(): Promise<void>
  importSongs(): Promise<void>
  importEasyWorship(): Promise<void>
  exportSongs(): Promise<void>
  saveTemplate(name: string): void
  loadTemplate(id: string, mode: 'replace' | 'append'): void
  deleteTemplate(id: string): void
  newService(): void
  setItemMinutes(id: string, minutes: number): void
  setItemLoop(id: string, seconds: number): void
  setServiceMinutes(n: number): void
  finishRun(): void
  resetRunLog(): void
  addCountdownItem(timeHHMM: string): void
  importBible(): Promise<void>
  downloadBible(urlOrId: string, name?: string): Promise<boolean>
  deleteBible(id: string): Promise<void>
  addTextItem(title: string, text: string): void
  addMediaItem(mediaId: string): void
  videoEnded(): void
  setAfterVideo(id: string, v: 'videos' | 'next' | 'hold'): void
  removeItem(id: string): void
  moveItem(from: number, to: number): void
  insertSongAt(songId: string, at: number): void
  setLinesPerSlide(id: string, n: number): void
  undo(): void
  redo(): void

  saveSong(song: Song): void
  deleteSong(id: string): void

  setUi(
    p: Partial<
      Pick<
        AppState,
        | 'paletteOpen' | 'editingSong' | 'remoteOpen' | 'displays' | 'outputs'
        | 'dockTab' | 'page' | 'soundCheckOpen' | 'reportOpen' | 'helpOpen' | 'welcomeOpen' | 'importReport' | 'bibleStoreOpen' | 'editingTheme' | 'gridSize'
      >
    >
  ): void
  notify(msg: string): void
}

let toastTimer: ReturnType<typeof setTimeout> | undefined
let lastBgId = ''

function applyBrand(id: BrandId): void {
  document.documentElement.dataset.brand = id
  document.title = 'Magnify'
}

let lastAdvance = Date.now()

export const useApp = create<AppState>((set, get) => {
  // Send the current state to the output windows and the phone remote.
  const publish = (): void => {
    const s = get()
    const item = s.live ? s.schedule.find((i) => i.id === s.live!.itemId) : undefined
    let slide: Slide | null = null
    let next: Slide | null = null
    if (item && s.live) {
      const slides = slidesOf(item, s.songs)
      slide = slides[s.live.index] ?? null
      next = slides[s.live.index + 1] ?? null
      if (!next) {
        const nextItem = s.schedule[s.schedule.findIndex((i) => i.id === item.id) + 1]
        next = nextItem ? (slidesOf(nextItem, s.songs)[0] ?? null) : null
      }
    }
    const seq = s.seq + 1
    set({ seq })
    const shownItem = item ?? s.schedule.find((i) => i.id === s.selectedId) ?? null
    const look = resolveLook(s, shownItem)
    let video = s.video
    if (look.background.id !== lastBgId) {
      lastBgId = look.background.id
      // A different clip: start it from the beginning, keep the operator's loop / sound choices.
      video = { ...s.video, playing: true, pos: 0, at: Date.now(), rev: s.video.rev + 1 }
      set({ video })
    }
    window.lumina.setLive({
      slide,
      next,
      mode: s.mode,
      theme: look.theme,
      background: look.background,
      transitionMs: s.transitionMs,
      alert: s.alert,
      timer: s.timer,
      brand: s.brand,
      stage: s.stage,
      audience: s.audience,
      logo: s.logoId ? (allBackgrounds(s.media).find((b) => b.id === s.logoId) ?? null) : null,
      video,
      seq
    })

    // Snapshot for the phone remote
    const shown = item ?? s.schedule.find((i) => i.id === s.selectedId) ?? null
    const slides = shown ? slidesOf(shown, s.songs) : []
    const liveIdx = item && s.live ? s.live.index : -1
    let nextUp: { title: string; label: string; text: string } | null = null
    const cur = liveIdx >= 0 ? liveIdx : -1
    if (shown && cur + 1 < slides.length) {
      const n = slides[cur + 1]
      nextUp = { title: shown.title, label: n.label, text: n.lines.join(' / ') }
    } else if (shown) {
      const k = s.schedule.findIndex((i) => i.id === shown.id)
      const nx = k >= 0 ? s.schedule[k + 1] : undefined
      const first = nx ? slidesOf(nx, s.songs)[0] : undefined
      if (nx && first) nextUp = { title: nx.title, label: first.label, text: first.lines.join(' / ') }
    }
    window.lumina.pushSnapshot({
      next: nextUp,
      itemId: shown?.id ?? null,
      title: shown?.title ?? '',
      slides: slides.map((sl) => ({ id: sl.id, label: sl.label, text: sl.lines.join(' / ') })),
      liveIndex: item && s.live ? s.live.index : -1,
      mode: s.mode,
      schedule: s.schedule.map((i) => ({ id: i.id, title: i.title, type: i.type }))
    })
  }

  const commit = (schedule: ScheduleItem[]): void => {
    const { schedule: cur, past } = get()
    set({ schedule, past: [...past.slice(-49), cur], future: [] })
    // If the live item vanished, drop it from the output.
    const live = get().live
    if (live && !schedule.some((i) => i.id === live.itemId)) set({ live: null })
    publish()
  }

  const addItem = (item: ScheduleItem, goLive?: boolean): void => {
    commit([...get().schedule, item])
    set({ selectedId: item.id, previewIndex: 0 })
    if (goLive) get().goLive(item.id, 0)
    else publish()
  }

  return {
    ready: false,
    songs: [],
    bibles: [],
    bibleId: 'kjv-sample',
    schedule: [],
    past: [],
    future: [],
    selectedId: null,
    previewIndex: 0,
    live: null,
    mode: 'logo',
    themeId: 'modern',
    bgId: null,
    customThemes: [],
    media: [],
    transitionMs: 450,
    alert: null,
    timer: null,
    seq: 0,
    dockTab: 'songs',
    page: 'operate',
    helpOpen: false,
    welcomeOpen: false,
    bibleStoreOpen: false,
    brand: DEFAULT_BRAND,
    stage: DEFAULT_STAGE,
    audience: DEFAULT_AUDIENCE,
    video: DEFAULT_VIDEO,
    logoId: null,
    previewOn: true,
    suggestion: null,
    heard: '',
    listenAuto: true,
    transcript: [],
    maybe: [],
    listening: 'off',
    listenLog: [],
    importReport: null,
    editingTheme: null,
    gridSize: 230,
    paletteOpen: false,
    editingSong: null,
    remoteOpen: false,
    toast: null,
    templates: [],
    serviceMinutes: 60,
    runLog: [],
    runEnd: null,
    soundCheckOpen: false,
    reportOpen: false,
    displays: [],
    outputs: { output: false, stage: false, output2: false },

    async init() {
      const api = window.lumina
      let schedule = await api.storeGet<ScheduleItem[]>('schedule')
      const settings = await api.storeGet<{ themeId: string; bgId?: string | null; transitionMs: number; bibleId?: string; brand?: string; stage?: Partial<StageConfig>; audience?: Partial<AudienceConfig>; logoId?: string | null; previewOn?: boolean; serviceMinutes?: number }>('settings')
      const customThemes = (await api.storeGet<Theme[]>('themes')) ?? []
      const media = (await api.storeGet<MediaFile[]>('media')) ?? []
      const templates = (await api.storeGet<ServiceTemplate[]>('templates')) ?? []
      const runData = await api.storeGet<{ log: { itemId: string; title: string; at: number }[]; end: number | null }>('runlog')

      // Songs live in the SQLite library. One-time move of songs saved by earlier versions (JSON).
      const legacy = await api.storeGet<Song[]>('songs')
      if (legacy?.length) {
        for (const song of legacy) await api.songsSave(song)
        await api.storeSet('songs', [])
      }
      let songs = await api.songsList()
      const firstRun = schedule === null
      if (!(await api.storeGet('welcomed'))) set({ welcomeOpen: true })
      if (firstRun && songs.length === 0) {
        await api.songsSave(SAMPLE_SONG)
        songs = [SAMPLE_SONG]
      }
      const bibles = await api.bibleList()
      const bibleId = bibles.some((b) => b.id === settings?.bibleId) ? settings!.bibleId! : (bibles.find((b) => b.id === 'kjv')?.id ?? bibles[0]?.id ?? 'kjv-sample')
      if (firstRun) {
        const john = await api.bibleLookup(bibleId, { book: 'John', chapter: 3, start: 16, end: 17 })
        schedule = [
          { id: uid(), type: 'song', title: SAMPLE_SONG.title, songId: SAMPLE_SONG.id, linesPerSlide: 2 },
          {
            id: uid(), type: 'scripture', title: 'John 3:16-17', linesPerSlide: 0,
            scripture: { reference: 'John 3:16-17', verses: john }
          },
          {
            id: uid(), type: 'text', title: 'Welcome', linesPerSlide: 0,
            text: 'Welcome to our service\nWe are glad you are here\n\nAnnouncements\nCoffee and fellowship after the service'
          }
        ]
      }
      const brand = brandOf(settings?.brand).id
      applyBrand(brand)
      set({
        brand,
        stage: { ...DEFAULT_STAGE, ...(settings?.stage ?? {}), message: '' },
        audience: { ...DEFAULT_AUDIENCE, ...(settings?.audience ?? {}) },
        logoId: media.some((m) => `media:${m.id}` === settings?.logoId) ? settings!.logoId! : null,
        previewOn: settings?.previewOn ?? true,
        songs,
        bibles,
        bibleId,
        schedule: schedule ?? [],
        customThemes,
        media,
        templates,
        runLog: runData?.log ?? [],
        runEnd: runData?.end ?? null,
        serviceMinutes: settings?.serviceMinutes ?? 60,
        themeId: allThemes(customThemes).some((t) => t.id === settings?.themeId) ? settings!.themeId : 'modern',
        bgId: settings?.bgId ?? null,
        transitionMs: settings?.transitionMs ?? 450,
        selectedId: schedule?.[0]?.id ?? null,
        displays: await api.getDisplays(),
        outputs: await api.getOutputState(),
        ready: true
      })
      publish()

      window.addEventListener('lumina-video-ended', () => useApp.getState().videoEnded())

      // Announcement / pre-service loops: an item with "advance every N s" cycles its slides by itself.
      setInterval(() => {
        const st = useApp.getState()
        if (!st.live || st.mode !== 'show') return
        const it = st.schedule.find((i) => i.id === st.live!.itemId)
        if (!it?.loopSeconds || Date.now() - lastAdvance < it.loopSeconds * 1000) return
        const n = st.slidesFor(it.id).length
        if (n > 1) st.goLive(it.id, (st.live.index + 1) % n)
        else lastAdvance = Date.now()
      }, 500)

      // Autosave (debounced) so a crash or power cut never loses the service plan.
      let timer: ReturnType<typeof setTimeout> | undefined
      useApp.subscribe((s, prev) => {
        const same =
          s.schedule === prev.schedule && s.bibleId === prev.bibleId && s.themeId === prev.themeId &&
          s.bgId === prev.bgId && s.transitionMs === prev.transitionMs && s.brand === prev.brand && s.stage === prev.stage && s.audience === prev.audience && s.logoId === prev.logoId && s.previewOn === prev.previewOn &&
          s.customThemes === prev.customThemes && s.media === prev.media && s.templates === prev.templates &&
          s.serviceMinutes === prev.serviceMinutes && s.runLog === prev.runLog && s.runEnd === prev.runEnd
        if (same) return
        clearTimeout(timer)
        timer = setTimeout(() => {
          api.storeSet('schedule', s.schedule)
          api.storeSet('settings', { themeId: s.themeId, bgId: s.bgId, transitionMs: s.transitionMs, bibleId: s.bibleId, brand: s.brand, stage: s.stage, audience: s.audience, logoId: s.logoId, previewOn: s.previewOn, serviceMinutes: s.serviceMinutes })
          api.storeSet('runlog', { log: s.runLog, end: s.runEnd })
          api.storeSet('themes', s.customThemes)
          api.storeSet('media', s.media)
          api.storeSet('templates', s.templates)
        }, 400)
      })
    },

    slidesFor(itemId) {
      const item = get().schedule.find((i) => i.id === itemId)
      return item ? slidesOf(item, get().songs) : []
    },

    select(itemId, index = 0) {
      set({ selectedId: itemId, previewIndex: index })
      publish() // keeps the phone remote's slide list in sync
    },
    setPreviewIndex(i) {
      set({ previewIndex: i })
    },

    goLive(itemId, index) {
      const slides = get().slidesFor(itemId)
      if (!slides.length) return
      if (get().suggestion?.itemId === itemId) set({ suggestion: null })
      lastAdvance = Date.now()
      {
        const target = get().schedule.find((i) => i.id === itemId)
        const wasMedia = get().schedule.find((i) => i.id === get().live?.itemId)?.type === 'media'
        const v = get().video
        if (target?.type === 'media') {
          // a clip or picture of its own: play once, full screen, with sound
          set({ video: { ...v, playing: true, pos: 0, at: Date.now(), loop: false, hideText: true, muted: false, rev: v.rev + 1 } })
        } else if (wasMedia) {
          set({ video: { ...v, loop: true, hideText: false, muted: true, rev: v.rev + 1 } })
        }
      }
      const log = get().runLog
      const it = get().schedule.find((i) => i.id === itemId)
      // the service report: remember when each item first went on screen
      if (it && (!log.length || log[log.length - 1].itemId !== itemId || get().runEnd)) {
        set({ runLog: get().runEnd ? [{ itemId, title: it.title, at: Date.now() }] : [...log, { itemId, title: it.title, at: Date.now() }], runEnd: null })
      }
      set({
        live: { itemId, index: Math.max(0, Math.min(index, slides.length - 1)) },
        selectedId: itemId,
        previewIndex: Math.max(0, Math.min(index, slides.length - 1)),
        mode: 'show'
      })
      publish()
    },

    next() {
      const s = get()
      if (!s.live) {
        const id = s.selectedId ?? s.schedule[0]?.id
        if (id) get().goLive(id, s.previewIndex)
        return
      }
      const slides = get().slidesFor(s.live.itemId)
      if (s.live.index + 1 < slides.length) return get().goLive(s.live.itemId, s.live.index + 1)
      const i = s.schedule.findIndex((x) => x.id === s.live!.itemId)
      const nxt = s.schedule[i + 1]
      if (nxt) get().goLive(nxt.id, 0)
    },

    prev() {
      const s = get()
      if (!s.live) return
      if (s.live.index > 0) return get().goLive(s.live.itemId, s.live.index - 1)
      const i = s.schedule.findIndex((x) => x.id === s.live!.itemId)
      const prevItem = s.schedule[i - 1]
      if (prevItem) get().goLive(prevItem.id, get().slidesFor(prevItem.id).length - 1)
    },

    toggleMode(m) {
      set({ mode: get().mode === m ? 'show' : m })
      publish()
    },
    setMode(m) {
      set({ mode: m })
      publish()
    },
    setTheme(id) {
      set({ themeId: id })
      publish()
    },
    setBackground(id) {
      set({ bgId: id })
      publish()
    },
    setItemTheme(itemId, themeId) {
      commit(get().schedule.map((i) => (i.id === itemId ? { ...i, themeId: themeId ?? undefined } : i)))
    },
    setItemBackground(itemId, bgId) {
      commit(get().schedule.map((i) => (i.id === itemId ? { ...i, bgId: bgId ?? undefined } : i)))
    },
    saveTheme(theme) {
      const list = get().customThemes
      set({
        customThemes: list.some((t) => t.id === theme.id)
          ? list.map((t) => (t.id === theme.id ? theme : t))
          : [...list, theme]
      })
      publish()
    },
    deleteTheme(id) {
      set({
        customThemes: get().customThemes.filter((t) => t.id !== id),
        themeId: get().themeId === id ? 'modern' : get().themeId,
        schedule: get().schedule.map((i) => (i.themeId === id ? { ...i, themeId: undefined } : i))
      })
      publish()
    },
    async importMedia() {
      const files = await window.lumina.importMedia()
      if (!files.length) return
      set({ media: [...get().media, ...files] })
      get().notify(`Added ${files.length} file${files.length > 1 ? 's' : ''} to Media`)
      publish()
    },
    addLiveSource(name, source) {
      const id = uid().slice(0, 8)
      set({ media: [...get().media, { id, name, kind: 'live', file: `live:${id}`, source }] })
      get().notify(`Added live source “${name}”`)
      publish()
      return id
    },
    removeMedia(id) {
      const m = get().media.find((x) => x.id === id)
      if (!m) return
      if (m.kind !== 'live') window.lumina.deleteMedia(m.file)
      const key = `media:${id}`
      set({
        media: get().media.filter((x) => x.id !== id),
        bgId: get().bgId === key ? null : get().bgId,
        logoId: get().logoId === key ? null : get().logoId,
        schedule: get().schedule.map((i) => (i.bgId === key ? { ...i, bgId: undefined } : i))
      })
      publish()
    },
    setTransition(ms) {
      set({ transitionMs: ms })
      publish()
    },
    showAlert(text) {
      set({ alert: text })
      publish()
    },
    hideAlert() {
      set({ alert: null })
      publish()
    },
    startTimer(seconds, label) {
      set({ timer: { label, endsAt: Date.now() + seconds * 1000 } })
      publish()
    },
    stopTimer() {
      set({ timer: null })
      publish()
    },

    addSongItem(songId, live) {
      const song = get().songs.find((x) => x.id === songId)
      if (!song) return
      addItem({ id: uid(), type: 'song', title: song.title, songId, linesPerSlide: 2 }, live)
    },

    async addScriptureItem(ref, live) {
      const verses = await window.lumina.bibleLookup(get().bibleId, ref)
      if (!verses.length) return false
      const reference = formatRef(ref)
      addItem(
        { id: uid(), type: 'scripture', title: reference, linesPerSlide: 0, scripture: { reference, verses, bibleId: get().bibleId, translation: bibleAbbr(get().bibleId, get().bibles.find((b) => b.id === get().bibleId)?.name) } },
        live
      )
      return true
    },

    setBible(id) {
      set({ bibleId: id })
    },
    setLogo(id) {
      set({ logoId: id })
      publish()
      get().notify(id ? 'Logo screen updated' : 'Logo screen reset to the app logo')
    },
    setMediaFit(id, fit) {
      set({ media: get().media.map((m) => (m.id === id ? { ...m, fit } : m)) })
      publish()
    },
    async suggestScripture(d) {
      const s = get()
      const useBible = d.bibleId && s.bibles.some((b) => b.id === d.bibleId) ? d.bibleId : s.bibleId
      const verses = await window.lumina.bibleLookup(useBible, d.ref)
      if (!verses.length) return false
      // a newer suggestion replaces an older one that was never put on screen
      let schedule = get().schedule
      const old = get().suggestion
      if (old && get().live?.itemId !== old.itemId) schedule = schedule.filter((i) => i.id !== old.itemId)
      const reference = formatRef(d.ref)
      const item: ScheduleItem = {
        id: uid(), type: 'scripture', title: reference, linesPerSlide: 0,
        scripture: { reference, verses, bibleId: useBible, translation: bibleAbbr(useBible, s.bibles.find((b) => b.id === useBible)?.name) }
      }
      commit([...schedule, item])
      set({
        selectedId: item.id,
        previewIndex: 0,
        suggestion: { itemId: item.id, reference, heard: d.heard, kind: d.kind, assumed: !!d.assumed, pct: Math.round(d.confidence * 100), alts: d.alts },
        listenLog: [{ at: Date.now(), ref: d.ref, heard: d.heard, kind: d.kind }, ...get().listenLog].slice(0, 6)
      })
      publish()
      return true
    },
    /** Move a scripture item to the verse after (or before) the ones it shows. Works on the live item too. */
    async stepVerse(itemId, dir, asPreview) {
      const s = get()
      const it = s.schedule.find((i) => i.id === itemId)
      const sc = it?.scripture
      if (!it || !sc || !sc.verses.length) return
      const base = parseReference(sc.reference)
      if (!base) return
      const first = sc.verses[0].n
      const last = sc.verses[sc.verses.length - 1].n
      let ref: ParsedRef = { book: base.book, chapter: base.chapter, start: dir === 1 ? last + 1 : first - 1 }
      const bid = sc.bibleId ?? s.bibleId
      let verses = ref.start! >= 1 ? await window.lumina.bibleLookup(bid, ref) : []
      if (!verses.length) {
        // end (or start) of the chapter: carry on into the neighbouring chapter
        const ch = base.chapter + dir
        if (ch < 1) return get().notify('This is the first verse of the book')
        const all = await window.lumina.bibleLookup(bid, { book: base.book, chapter: ch })
        if (!all.length) return get().notify(dir === 1 ? 'End of the book' : 'This is the first verse of the book')
        const v = dir === 1 ? all[0] : all[all.length - 1]
        ref = { book: base.book, chapter: ch, start: v.n }
        verses = [v]
      }
      if (asPreview) {
        await get().suggestScripture({ ref, confidence: 1, kind: 'verse-only', heard: formatRef(ref) })
        return
      }
      const reference = formatRef(ref)
      const translation = sc.translation
      commit(get().schedule.map((i) => (i.id === itemId ? { ...i, title: reference, scripture: { reference, verses, translation, bibleId: bid } } : i)))
      set({ previewIndex: 0, ...(get().live?.itemId === itemId ? { live: { itemId, index: 0 } } : {}), ...(get().suggestion?.itemId === itemId ? { suggestion: { ...get().suggestion!, reference, heard: reference, alts: undefined, pct: undefined } } : {}) })
      publish()
    },
    /** Show the same verses in another translation. */
    async setScriptureBible(itemId, bibleId) {
      const s = get()
      const it = s.schedule.find((i) => i.id === itemId)
      const base = it?.scripture ? parseReference(it.scripture.reference) : null
      if (!it?.scripture || !base) return
      const verses = await window.lumina.bibleLookup(bibleId, base)
      if (!verses.length) return get().notify('That verse is not in this translation')
      const translation = bibleAbbr(bibleId, s.bibles.find((b) => b.id === bibleId)?.name)
      commit(get().schedule.map((i) => (i.id === itemId ? { ...i, scripture: { ...i.scripture!, verses, translation, bibleId } } : i)))
      publish()
    },
    /** Add the next verse to the ones already showing (John 3:16 becomes John 3:16-17). */
    async extendVerse(itemId) {
      const s = get()
      const it = s.schedule.find((i) => i.id === itemId)
      const sc = it?.scripture
      const base = sc ? parseReference(sc.reference) : null
      if (!it || !sc || !base) return
      const first = sc.verses[0].n
      const last = sc.verses[sc.verses.length - 1].n
      const more = await window.lumina.bibleLookup(sc.bibleId ?? s.bibleId, { book: base.book, chapter: base.chapter, start: last + 1 })
      if (!more.length) return get().notify('No more verses in this chapter')
      const verses = [...sc.verses, ...more]
      const reference = formatRef({ book: base.book, chapter: base.chapter, start: first, end: last + 1 })
      commit(get().schedule.map((i) => (i.id === itemId ? { ...i, title: reference, scripture: { ...sc, reference, verses } } : i)))
      if (get().suggestion?.itemId === itemId) set({ suggestion: { ...get().suggestion!, reference, heard: reference, alts: undefined, pct: undefined } })
      publish()
    },
    dismissSuggestion() {
      const sug = get().suggestion
      if (!sug) return
      const keep = get().live?.itemId === sug.itemId
      const schedule = keep ? get().schedule : get().schedule.filter((i) => i.id !== sug.itemId)
      if (!keep) commit(schedule)
      set({ suggestion: null, selectedId: keep ? get().selectedId : (schedule[schedule.length - 1]?.id ?? null), previewIndex: 0 })
      publish()
    },
    setPreviewOn(on) {
      set({ previewOn: on })
    },
    setAudience(p) {
      set({ audience: { ...get().audience, ...p } })
      publish()
    },
    videoDo(p) {
      const v = get().video
      const el = videoBus.el
      const dur = el && isFinite(el.duration) ? el.duration : 0
      const now = Date.now()
      const here = el ? el.currentTime : videoPos(v, dur, now)
      const { seek, playing, ...rest } = p
      const next: VideoControl = { ...v, ...rest, pos: seek ?? here, at: now, rev: v.rev + 1 }
      if (playing !== undefined) next.playing = playing
      set({ video: next })
      publish()
    },
    setStage(p) {
      set({ stage: { ...get().stage, ...p } })
      publish()
    },
    setBrand(id) {
      applyBrand(id)
      set({ brand: id })
      publish()
    },
    async refreshSongs() {
      set({ songs: await window.lumina.songsList() })
      publish()
    },
    async refreshBibles() {
      const bibles = await window.lumina.bibleList()
      set({ bibles, ...(bibles.some((b) => b.id === get().bibleId) ? {} : { bibleId: bibles.find((b) => b.id === 'kjv')?.id ?? bibles[0]?.id ?? '' }) })
    },
    async importSongs() {
      const r = await window.lumina.songsImport()
      if (r.imported) await get().refreshSongs()
      get().notify(r.failed.length ? `${r.message} ${r.failed[0]}` : r.message)
    },
    async importEasyWorship() {
      const r = await window.lumina.songsImportEw()
      if (r.imported) {
        await get().refreshSongs()
        await get().refreshBibles()
      }
      get().notify(r.message)
      if (r.report) set({ importReport: r.report })
    },
    async exportSongs() {
      const file = await window.lumina.songsExport()
      if (file) get().notify('Songs backed up')
    },
    async importBible() {
      const r = await window.lumina.bibleImport()
      if (r.bible) {
        await get().refreshBibles()
        set({ bibleId: r.bible.id })
      }
      get().notify(r.message)
    },
    async downloadBible(urlOrId, name) {
      const r = await window.lumina.bibleDownload(urlOrId, name)
      if (r.bible) {
        await get().refreshBibles()
        set({ bibleId: r.bible.id })
      }
      get().notify(r.message)
      return !!r.bible
    },
    async deleteBible(id) {
      await window.lumina.bibleDelete(id)
      await get().refreshBibles()
      if (get().bibleId === id) set({ bibleId: get().bibles[0]?.id ?? '' })
    },

    addMediaItem(mediaId) {
      const m = get().media.find((x) => x.id === mediaId)
      if (!m || m.kind === 'audio') return
      addItem({ id: uid(), type: 'media', title: m.name.replace(/\.[^.]+$/, ''), linesPerSlide: 0, bgId: `media:${m.id}`, afterVideo: 'videos' })
      get().notify(`Added “${m.name}” to the service`)
    },

    setAfterVideo(id, v) {
      commit(get().schedule.map((i) => (i.id === id ? { ...i, afterVideo: v } : i)))
    },

    /** The clip on the main screen reached its end: carry on to the next video, or the next item, or hold. */
    videoEnded() {
      const s = get()
      if (!s.live || s.mode !== 'show') return
      const i = s.schedule.findIndex((x) => x.id === s.live!.itemId)
      const cur = s.schedule[i]
      if (!cur || cur.type !== 'media' || s.video.loop) return
      const nxt = s.schedule[i + 1]
      const rule = cur.afterVideo ?? 'videos'
      if (!nxt || rule === 'hold') return
      if (rule === 'videos' && nxt.type !== 'media') return
      get().goLive(nxt.id, 0)
    },

    addTextItem(title, text) {
      addItem({ id: uid(), type: 'text', title: title || 'Text', linesPerSlide: 0, text })
    },

    saveTemplate(name) {
      const items = get().schedule
      if (!items.length) return get().notify('Add something to the service first')
      const nm = name.trim() || 'Service'
      const t: ServiceTemplate = { id: uid(), name: nm, items: JSON.parse(JSON.stringify(items)) }
      set({ templates: [...get().templates.filter((x) => x.name !== nm), t] })
      get().notify(`Saved template “${nm}”`)
    },

    loadTemplate(id, mode) {
      const t = get().templates.find((x) => x.id === id)
      if (!t) return
      const fresh: ScheduleItem[] = JSON.parse(JSON.stringify(t.items)).map((i: ScheduleItem) => ({ ...i, id: uid() }))
      commit(mode === 'append' ? [...get().schedule, ...fresh] : fresh)
      set({ selectedId: fresh[0]?.id ?? null, previewIndex: 0 })
      get().notify(`Loaded “${t.name}”`)
    },

    deleteTemplate(id) {
      set({ templates: get().templates.filter((x) => x.id !== id) })
    },

    setItemMinutes(id, minutes) {
      commit(get().schedule.map((i) => (i.id === id ? { ...i, minutes: Math.max(0, Math.min(240, Math.round(minutes))) || undefined } : i)))
    },

    setItemLoop(id, seconds) {
      commit(get().schedule.map((i) => (i.id === id ? { ...i, loopSeconds: seconds > 0 ? Math.max(2, Math.min(120, Math.round(seconds))) : undefined } : i)))
    },

    setServiceMinutes(n) {
      set({ serviceMinutes: Math.max(1, Math.min(480, Math.round(n) || 60)) })
    },

    finishRun() {
      if (get().runLog.length) set({ runEnd: Date.now() })
    },

    resetRunLog() {
      set({ runLog: [], runEnd: null })
    },

    addCountdownItem(hhmm) {
      addItem({
        id: uid(), type: 'text', title: `Countdown to ${hhmm}`, linesPerSlide: 0,
        text: `Service starts in\n{countdown ${hhmm}}`, minutes: undefined
      })
    },

    newService() {
      commit([])
      set({ selectedId: null, previewIndex: 0 })
    },

    removeItem(id) {
      commit(get().schedule.filter((i) => i.id !== id))
      if (get().selectedId === id) set({ selectedId: get().schedule[0]?.id ?? null, previewIndex: 0 })
    },

    moveItem(from, to) {
      const arr = [...get().schedule]
      if (from === to || from < 0 || from >= arr.length) return
      const [it] = arr.splice(from, 1)
      arr.splice(to > from ? to - 1 : to, 0, it)
      commit(arr)
    },

    insertSongAt(songId, at) {
      const song = get().songs.find((x) => x.id === songId)
      if (!song) return
      const item: ScheduleItem = { id: uid(), type: 'song', title: song.title, songId, linesPerSlide: 2 }
      const arr = [...get().schedule]
      arr.splice(at, 0, item)
      commit(arr)
      set({ selectedId: item.id, previewIndex: 0 })
    },

    setLinesPerSlide(id, n) {
      commit(get().schedule.map((i) => (i.id === id ? { ...i, linesPerSlide: n } : i)))
      const live = get().live
      if (live?.itemId === id) {
        // keep the audience on the same text if the index no longer exists
        const len = get().slidesFor(id).length
        if (live.index >= len) set({ live: { itemId: id, index: Math.max(0, len - 1) } })
      }
      publish()
    },

    undo() {
      // After Clear / Black / Logo, Undo first brings the text back.
      if (get().mode !== 'show') {
        set({ mode: 'show' })
        publish()
        return
      }
      const { past, schedule, future } = get()
      if (!past.length) return
      set({ schedule: past[past.length - 1], past: past.slice(0, -1), future: [schedule, ...future] })
      publish()
    },
    redo() {
      const { past, schedule, future } = get()
      if (!future.length) return
      set({ schedule: future[0], future: future.slice(1), past: [...past, schedule] })
      publish()
    },

    saveSong(song) {
      window.lumina.songsSave(song)
      const exists = get().songs.some((x) => x.id === song.id)
      set({
        songs: exists ? get().songs.map((x) => (x.id === song.id ? song : x)) : [...get().songs, song],
        // keep schedule titles in sync with the song title
        schedule: get().schedule.map((i) => (i.songId === song.id ? { ...i, title: song.title } : i))
      })
      publish()
    },

    deleteSong(id) {
      window.lumina.songsDelete(id)
      set({ songs: get().songs.filter((x) => x.id !== id) })
      commit(get().schedule.filter((i) => i.songId !== id))
    },

    setUi(p) {
      set(p)
    },

    notify(msg) {
      set({ toast: msg })
      clearTimeout(toastTimer)
      toastTimer = setTimeout(() => set({ toast: null }), 2600)
    }
  }
})

export const newSongId = uid
