import type { ScheduleItem, Slide, Song } from './types'

export interface Section {
  label: string
  lines: string[]
}

const MARKER = /^\s*\[(.+?)\]\s*$/

/** Turn song text into sections.
 *  Sections start at a `[Label]` line. Without markers, blank lines separate sections. */
export function parseSong(text: string): Section[] {
  const sections: Section[] = []
  let current: Section | null = null
  let unlabeled = 0
  const push = () => {
    if (current && current.lines.length) sections.push(current)
    current = null
  }
  for (const raw of text.replace(/\r/g, '').split('\n')) {
    const m = raw.match(MARKER)
    if (m) {
      push()
      current = { label: m[1].trim(), lines: [] }
    } else if (raw.trim() === '') {
      // A blank line ends an unlabeled block; labeled blocks continue until the next marker.
      if (current && current.label.startsWith('Part ')) push()
    } else {
      if (!current) current = { label: `Part ${++unlabeled}`, lines: [] }
      current.lines.push(raw.trim())
    }
  }
  push()
  return sections
}

/** Apply the song's arrangement ("Verse 1, Chorus, Verse 2, Chorus") if present. */
export function arrange(sections: Section[], order?: string): Section[] {
  if (!order || !order.trim()) return sections
  const byLabel = new Map(sections.map((s) => [s.label.toLowerCase(), s]))
  const out: Section[] = []
  for (const part of order.split(',')) {
    const s = byLabel.get(part.trim().toLowerCase())
    if (s) out.push(s)
  }
  return out.length ? out : sections
}

function chunk<T>(arr: T[], n: number): T[][] {
  if (n <= 0 || arr.length <= n) return [arr]
  const out: T[][] = []
  for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n))
  return out
}

/** Auto-reflow: the same lyrics re-split into 1/2/4 lines per slide, instantly. */
export function songToSlides(song: Song, linesPerSlide: number): Slide[] {
  const slides: Slide[] = []
  arrange(parseSong(song.text), song.order).forEach((section, si) => {
    const parts = chunk(section.lines, linesPerSlide)
    parts.forEach((lines, pi) => {
      slides.push({
        id: `${song.id}:${si}:${pi}`,
        kind: 'song',
        label: parts.length > 1 ? `${section.label} (${pi + 1}/${parts.length})` : section.label,
        lines
      })
    })
  })
  return slides
}

/** Group scripture verses into slides of a readable size. */
export function scriptureToSlides(
  itemId: string,
  reference: string,
  verses: { n: number; text: string }[],
  maxChars = 240,
  translation?: string
): Slide[] {
  const bookChapter = reference.replace(/:[\d\-–]+$/, '').trim() // "John 3:16-17" -> "John 3"
  const slides: Slide[] = []
  let group: { n: number; text: string }[] = []
  let len = 0
  const flush = () => {
    if (!group.length) return
    const a = group[0].n
    const b = group[group.length - 1].n
    const ref = `${bookChapter}:${a === b ? a : `${a}–${b}`}`
    slides.push({
      id: `${itemId}:s${slides.length}`,
      kind: 'scripture',
      label: ref,
      lines: [group.map((v) => v.text).join(' ')],
      reference: translation ? `${ref} · ${translation}` : ref
    })
    group = []
    len = 0
  }
  for (const v of verses) {
    if (group.length && len + v.text.length > maxChars) flush()
    group.push(v)
    len += v.text.length
  }
  flush()
  return slides
}

export function textToSlides(itemId: string, text: string): Slide[] {
  return text
    .replace(/\r/g, '')
    .split(/\n\s*\n/)
    .map((b) => b.trim())
    .filter(Boolean)
    .map((block, i) => ({
      id: `${itemId}:t${i}`,
      kind: 'text' as const,
      label: `Slide ${i + 1}`,
      lines: block.split('\n').map((l) => l.trim())
    }))
}

/** Compute the slides of any schedule item. */
export function slidesOf(item: ScheduleItem, songs: Song[]): Slide[] {
  if (item.type === 'song') {
    const song = songs.find((s) => s.id === item.songId)
    return song ? songToSlides(song, item.linesPerSlide) : []
  }
  if (item.type === 'scripture' && item.scripture) {
    return scriptureToSlides(item.id, item.scripture.reference, item.scripture.verses, 240, item.scripture.translation)
  }
  if (item.type === 'media') return [{ id: `${item.id}:m`, kind: 'media', label: 'Media', lines: [] }]
  return textToSlides(item.id, item.text ?? '')
}
