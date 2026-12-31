import { BOOK_NAMES, findBook } from '../shared/bible'
import type { BibleRow, NewSong } from './db'

// Importers turn files from other software into Magnify's own format.
// They are deliberately forgiving: real-world files are messy.

const stripBom = (s: string): string => s.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
const baseName = (file: string): string =>
  file.split(/[\\/]/).pop()!.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').trim() || 'Untitled'

// ═══════════════════════════ Songs ═══════════════════════════

const SECTION =
  /^(verse|chorus|pre[- ]?chorus|bridge|tag|intro|outro|ending|interlude|refrain|coda|instrumental|channel|turnaround)\s*\d*\s*:?$/i

const FOOTER =
  /^(ccli\b|©|\(c\)|copyright|for use solely|public domain|all rights reserved|used by permission|administered by)/i
const AUTHOR_LINE = /^(?:words(?: and music)?(?: by)?|authors?|music by|written by|lyrics by)\s*[:\-]?\s*(.+)$/i

/** Tidy lyrics: one blank line between sections, no trailing spaces. */
function tidy(text: string): string {
  return text
    .split('\n')
    .map((l) => l.replace(/\s+$/, ''))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

export function parseSongFile(fileName: string, raw: string): NewSong[] {
  const content = stripBom(raw)
  const ext = (fileName.match(/\.([^.\\/]+)$/)?.[1] ?? '').toLowerCase()
  const head = content.trimStart().slice(0, 400)

  if (ext === 'usr') {
    throw new Error('SongSelect .usr files are not supported yet. Download the .txt version of the song instead.')
  }
  if ((head.startsWith('{') || head.startsWith('[')) && ext !== 'cho') {
    const fromJson = tryMagnifyJson(content)
    if (fromJson) return fromJson
  }
  if (/<song[\s>]/i.test(head) || (head.startsWith('<?xml') && /<lyrics/i.test(content))) {
    return [parseOpenSong(content, fileName)]
  }
  if (['cho', 'chordpro', 'crd', 'pro', 'chopro'].includes(ext) || /^\s*\{\s*(title|t|start_of_\w+|sov|soc)\b/im.test(head)) {
    return [parseChordPro(content, fileName)]
  }
  return [parsePlain(content, fileName)]
}

function tryMagnifyJson(content: string): NewSong[] | null {
  let data: unknown
  try {
    data = JSON.parse(content)
  } catch {
    return null
  }
  const list = Array.isArray(data) ? data : (data as { songs?: unknown })?.songs
  if (!Array.isArray(list)) return null
  const out: NewSong[] = []
  for (const s of list as Record<string, unknown>[]) {
    const title = String(s.title ?? s.name ?? '').trim()
    const text = String(s.text ?? s.lyrics ?? '').trim()
    if (title && text) {
      out.push({
        title,
        text: tidy(text),
        author: s.author ? String(s.author) : undefined,
        order: s.order ? String(s.order) : undefined
      })
    }
  }
  return out.length ? out : null
}

// ── OpenSong (XML) ──

const decodeXml = (s: string): string =>
  s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')

const xmlTag = (xml: string, name: string): string => {
  const m = xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i'))
  return m ? decodeXml(m[1]).trim() : ''
}

const OS_NAMES: Record<string, string> = {
  V: 'Verse', C: 'Chorus', B: 'Bridge', P: 'Pre-Chorus', T: 'Tag', I: 'Intro', O: 'Outro', E: 'Ending'
}
function osLabel(code: string): string {
  const m = code.trim().match(/^([A-Za-z]+)\s*(\d*)$/)
  if (!m) return code.trim()
  const name = OS_NAMES[m[1].toUpperCase()] ?? m[1]
  return m[2] ? `${name} ${m[2]}` : name
}

function parseOpenSong(xml: string, fileName: string): NewSong {
  const title = xmlTag(xml, 'title') || baseName(fileName)
  const author = xmlTag(xml, 'author')
  const lyrics = xmlTag(xml, 'lyrics')
  const out: string[] = []
  const labels: string[] = []
  for (const line of lyrics.split('\n')) {
    const m = line.match(/^\s*\[(.+?)\]\s*$/)
    if (m) {
      const label = osLabel(m[1])
      labels.push(label)
      out.push('', `[${label}]`)
    } else if (line.startsWith('.') || line.startsWith(';')) {
      continue // chord line or comment
    } else if (/^\s*-{3,}\s*$/.test(line) || /^\s*\|\|\s*$/.test(line)) {
      continue // slide-break markers: Magnify re-flows lines itself
    } else if (line.trim()) {
      out.push(line.replace(/^ /, '').replace(/\|\|/g, '').replace(/^\d+\s+(?=\S)/, (m) => m).trimEnd())
    }
  }
  const order = xmlTag(xml, 'presentation')
    .split(/\s+/)
    .filter(Boolean)
    .map(osLabel)
    .filter((l) => labels.includes(l))
    .join(', ')
  return { title, author: author || undefined, text: tidy(out.join('\n')), order: order || undefined }
}

// ── ChordPro ──

function parseChordPro(content: string, fileName: string): NewSong {
  let title = ''
  let author = ''
  let verseN = 0
  const out: string[] = []
  const section = (label: string) => out.push('', `[${label}]`)
  for (const line of content.split('\n')) {
    if (line.trim().startsWith('#')) continue
    const d = line.match(/^\s*\{\s*([a-z_]+)\s*(?::\s*(.*?))?\s*\}\s*$/i)
    if (d) {
      const key = d[1].toLowerCase()
      const val = (d[2] ?? '').trim()
      if (key === 'title' || key === 't') title = val
      else if (['artist', 'author', 'composer', 'lyricist'].includes(key)) author = author || val
      else if ((key === 'subtitle' || key === 'st') && !author) author = val
      else if (key === 'start_of_verse' || key === 'sov') section(val || `Verse ${++verseN}`)
      else if (key === 'start_of_chorus' || key === 'soc') section(val || 'Chorus')
      else if (key === 'start_of_bridge' || key === 'sob') section(val || 'Bridge')
      else if (['comment', 'c', 'comment_italic', 'ci', 'comment_box', 'cb'].includes(key) && SECTION.test(val)) {
        section(val.replace(/:$/, ''))
      }
      continue
    }
    out.push(line.replace(/\[[^\]]*\]/g, '').trimEnd())
  }
  return { title: title || baseName(fileName), author: author || undefined, text: tidy(out.join('\n')) }
}

// ── Plain text (also CCLI SongSelect .txt) ──

function parsePlain(content: string, fileName: string): NewSong {
  const lines = content.split('\n').map((l) => l.trimEnd())
  let title = ''
  let author = ''

  // SongSelect style: first line is the title, then a blank line, then a section label.
  const firstIdx = lines.findIndex((l) => l.trim())
  if (firstIdx >= 0 && lines[firstIdx + 1] !== undefined && lines[firstIdx + 1].trim() === '') {
    const next = lines.slice(firstIdx + 2).find((l) => l.trim())
    const first = lines[firstIdx].trim()
    if (next && (SECTION.test(next.trim()) || /^\[.+\]$/.test(next.trim())) && !SECTION.test(first) && first.length < 90) {
      title = first.replace(/^\[|\]$/g, '')
      lines.splice(0, firstIdx + 1)
    }
  }

  // Footer: copyright / CCLI lines at the end.
  while (lines.length && (!lines[lines.length - 1].trim() || FOOTER.test(lines[lines.length - 1].trim()) || AUTHOR_LINE.test(lines[lines.length - 1].trim()))) {
    const last = lines.pop()!.trim()
    const a = last.match(AUTHOR_LINE)
    if (a && !author) author = a[1].trim()
  }

  const out = lines.map((l) => {
    const t = l.trim()
    return SECTION.test(t) ? `[${t.replace(/:$/, '')}]` : l
  })
  return { title: title || baseName(fileName), author: author || undefined, text: tidy(out.join('\n')) }
}

// ═══════════════════════════ Bibles ═══════════════════════════

export interface ParsedBible {
  name: string
  rows: BibleRow[]
}

const clean = (t: unknown): string => String(t ?? '').replace(/\s+/g, ' ').trim()

function bookByIndex(i: number): string | null {
  return BOOK_NAMES[i] ?? null
}
function bookFrom(value: unknown, fallbackIndex?: number): string | null {
  if (typeof value === 'number') return bookByIndex(value - 1)
  const s = String(value ?? '').trim()
  if (/^\d+$/.test(s)) return bookByIndex(parseInt(s, 10) - 1)
  return findBook(s) ?? (fallbackIndex != null ? bookByIndex(fallbackIndex) : null)
}

export function parseBibleFile(fileName: string, raw: string): ParsedBible {
  const content = stripBom(raw)
  const fallbackName = baseName(fileName)
  const head = content.trimStart()
  let name = fallbackName
  let rows: BibleRow[] = []

  if (head.startsWith('{') || head.startsWith('[')) {
    let data: any
    try {
      data = JSON.parse(content)
    } catch {
      throw new Error('This file looks like JSON but could not be read.')
    }
    name = clean(data?.name ?? data?.translation ?? data?.version ?? data?.abbreviation) || fallbackName
    rows = rowsFromJson(data)
  } else {
    rows = rowsFromText(content)
  }
  if (!rows.length) {
    throw new Error(
      'No verses were found. Supported: JSON (Magnify, "books/chapters/verses", flat verse lists, array of books) or text lines like "John 3:16 For God so loved…".'
    )
  }
  return { name, rows }
}

function rowsFromJson(data: any): BibleRow[] {
  const rows: BibleRow[] = []
  const push = (book: string | null, chapter: unknown, verse: unknown, text: unknown) => {
    const c = Number(chapter)
    const v = Number(verse)
    const t = clean(text)
    if (book && c > 0 && v > 0 && t) rows.push({ book, chapter: c, verse: v, text: t })
  }

  // 1. Magnify's own shape: { data: { Book: { chapter: { verse: "text" } } } }
  if (data?.data && typeof data.data === 'object' && !Array.isArray(data.data)) {
    for (const [b, chapters] of Object.entries<any>(data.data)) {
      const book = bookFrom(b)
      for (const [c, verses] of Object.entries<any>(chapters ?? {})) {
        for (const [v, text] of Object.entries<any>(verses ?? {})) push(book, c, v, text)
      }
    }
    return rows
  }

  // 2. A list of books (array, or { books: [...] })
  const books: any[] | null = Array.isArray(data) ? data : Array.isArray(data?.books) ? data.books : null
  if (books && books.length && (books[0]?.chapters || books[0]?.name || books[0]?.book)) {
    books.forEach((b, i) => {
      const book = bookFrom(b.name ?? b.book ?? b.abbrev ?? b.abbreviation, i)
      ;(b.chapters ?? []).forEach((ch: any, ci: number) => {
        if (Array.isArray(ch)) {
          // chapters: [["verse 1", "verse 2"], ...]
          ch.forEach((text: unknown, vi: number) => push(book, ci + 1, vi + 1, text))
        } else if (Array.isArray(ch?.verses)) {
          // chapters: [{ chapter: 1, verses: [{ verse: 1, text: "..." }] }]
          ch.verses.forEach((v: any, vi: number) => push(book, ch.chapter ?? ci + 1, v.verse ?? v.number ?? vi + 1, v.text))
        }
      })
    })
    if (rows.length) return rows
  }

  // 3. A flat list of verses
  const flat: any[] | null = Array.isArray(data?.verses) ? data.verses : Array.isArray(data) ? data : null
  if (flat) {
    for (const v of flat) push(bookFrom(v.book_name ?? v.book ?? v.bookName ?? v.b), v.chapter ?? v.c, v.verse ?? v.v, v.text ?? v.t)
  }
  return rows
}

function rowsFromText(content: string): BibleRow[] {
  const rows: BibleRow[] = []
  for (const line of content.split('\n')) {
    const tab = line.split('\t')
    if (tab.length >= 4 && /^\d+$/.test(tab[1].trim()) && /^\d+$/.test(tab[2].trim())) {
      const book = bookFrom(tab[0])
      if (book) rows.push({ book, chapter: +tab[1], verse: +tab[2], text: clean(tab.slice(3).join(' ')) })
      continue
    }
    const m = line.match(/^\s*((?:[1-3]\s*)?[A-Za-z][A-Za-z .]*?)\s+(\d+)\s*[:.]\s*(\d+)\s+(.+)$/)
    if (!m) continue
    const book = findBook(m[1])
    if (book) rows.push({ book, chapter: +m[2], verse: +m[3], text: clean(m[4]) })
  }
  return rows
}

export const slug = (s: string): string =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'bible'
