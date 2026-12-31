// "Sound check": a pre-service list of things that would go wrong in the room.
import { slidesOf } from './lyrics'
import type { MediaFile, ScheduleItem, Song } from './types'

export interface Issue {
  level: 'block' | 'warn' | 'ok'
  area: string
  title: string
  detail?: string
  itemId?: string
}

export interface CheckInput {
  schedule: ScheduleItem[]
  songs: Song[]
  media: MediaFile[]
  /** media file names that are no longer on disk */
  missingFiles: string[]
  bgId: string | null
  logoId: string | null
  outputOpen: boolean
  stageOpen: boolean
  listening: boolean
  serviceMinutes: number
}

export const plannedTotal = (s: ScheduleItem[]): number => s.reduce((n, i) => n + (i.minutes ?? 0), 0)

export function soundCheck(c: CheckInput): Issue[] {
  const out: Issue[] = []
  const byKey = new Map(c.media.map((m) => [`media:${m.id}`, m]))
  const gone = new Set(c.missingFiles)
  const mediaProblem = (key: string | null | undefined, what: string, itemId?: string): void => {
    if (!key || !key.startsWith('media:')) return
    const m = byKey.get(key)
    if (!m) out.push({ level: 'block', area: 'Media', title: `A file for ${what} was removed`, detail: 'Pick another background or logo.', itemId })
    else if (gone.has(m.file)) out.push({ level: 'block', area: 'Media', title: `"${m.name}" is missing`, detail: `The file for ${what} is no longer on this computer. Import it again or pick another.`, itemId })
  }

  if (!c.schedule.length) out.push({ level: 'block', area: 'Service', title: 'The service is empty', detail: 'Add songs, readings or text first.' })
  for (const it of c.schedule) {
    const slides = slidesOf(it, c.songs)
    if (!slides.length) out.push({ level: 'block', area: 'Slides', title: `"${it.title}" has no slides`, detail: 'The song may have been deleted from the library.', itemId: it.id })
    mediaProblem(it.bgId, `"${it.title}"`, it.id)
    if (it.type !== 'scripture') {
      for (const [i, s] of slides.entries()) {
        const chars = s.lines.join('').length
        if (s.lines.length > 7 || chars > 190) {
          out.push({ level: 'warn', area: 'Slides', title: `Slide ${i + 1} of "${it.title}" may be crowded`, detail: `${s.lines.length} lines, ${chars} characters. Split it into two slides.`, itemId: it.id })
          break
        }
      }
    }
  }
  mediaProblem(c.bgId, 'the main background')
  mediaProblem(c.logoId, 'the logo screen')

  const total = plannedTotal(c.schedule)
  if (total > 0 && c.serviceMinutes > 0 && total > c.serviceMinutes) {
    out.push({ level: 'warn', area: 'Timing', title: `Plan is ${total} min against a ${c.serviceMinutes} min service`, detail: `${total - c.serviceMinutes} min over. Trim planned minutes or extend the service.` })
  }
  if (!c.outputOpen) out.push({ level: 'warn', area: 'Screens', title: 'The main screen is not open', detail: 'Use Output (top bar) to choose the projector and open it.' })
  else out.push({ level: 'ok', area: 'Screens', title: 'Main screen is open' })
  if (!c.stageOpen) out.push({ level: 'warn', area: 'Screens', title: 'No stage monitor is open', detail: 'The people on stage will not see the next line or the clock.' })
  else out.push({ level: 'ok', area: 'Screens', title: 'Stage monitor is open' })
  if (!c.listening) out.push({ level: 'warn', area: 'Audio', title: 'Listening is off', detail: 'Spoken verse suggestions will not appear. Fine if you do not use it.' })
  if (!out.some((i) => i.level !== 'ok')) out.push({ level: 'ok', area: 'Service', title: 'Everything looks ready' })
  const rank = { block: 0, warn: 1, ok: 2 }
  return out.sort((a, b) => rank[a.level] - rank[b.level])
}

/** Chapters for a YouTube description, from when each item first went on screen. */
export function youtubeChapters(log: { title: string; at: number }[]): string {
  if (log.length < 3) return ''
  const t0 = log[0].at
  const rows: string[] = []
  let last = -1e9
  for (const e of log) {
    const s = Math.round((e.at - t0) / 1000)
    if (s - last < 10 && rows.length) continue
    const m = Math.floor(s / 60)
    const stamp = m >= 60 ? `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` : `${m}:${String(s % 60).padStart(2, '0')}`
    rows.push(`${stamp} ${e.title}`)
    last = s
  }
  return rows.length >= 3 ? rows.join('\n') : ''
}
