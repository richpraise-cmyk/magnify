import { unzipSync, strFromU8 } from 'fflate'
import { DatabaseSync } from 'node:sqlite'
import type { NewSong } from './db'
import { inflateSync } from 'node:zlib'
import { BOOK_NAMES } from '../shared/bible'

// Importers for PowerPoint and EasyWorship.

const unescapeXml = (s: string): string =>
  s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&amp;/g, '&')

/** Text of one slide (or notes) XML: paragraphs become lines, runs are joined. */
function paragraphsOf(xml: string): string[] {
  const out: string[] = []
  for (const p of xml.match(/<a:p[ >][\s\S]*?<\/a:p>/g) ?? []) {
    let line = ''
    const re = /<a:t(?:\s[^>]*)?>([\s\S]*?)<\/a:t>|<a:br\s*\/?>|<a:tab\s*\/>/g
    let m: RegExpExecArray | null
    while ((m = re.exec(p))) {
      if (m[1] !== undefined) line += unescapeXml(m[1])
      else line += m[0].startsWith('<a:tab') ? ' ' : '\n'
    }
    out.push(...line.split('\n').map((l) => l.trim()))
  }
  return out.filter((l, i, a) => l || (i > 0 && a[i - 1]))
}

/**
 * A PowerPoint file becomes ONE library entry; each PowerPoint slide becomes one Magnify section
 * ("Slide 1", "Slide 2" …). Text only: pictures, videos and animations are not carried over.
 */
export function parsePptx(fileName: string, data: Uint8Array): NewSong[] {
  let files: Record<string, Uint8Array>
  try {
    files = unzipSync(data, {
      filter: (f) => /^ppt\/(slides\/slide\d+\.xml|presentation\.xml|_rels\/presentation\.xml\.rels)$/.test(f.name)
    })
  } catch {
    throw new Error('not a PowerPoint (.pptx) file. Old .ppt files must be re-saved as .pptx first')
  }
  const pres = files['ppt/presentation.xml']
  const rels = files['ppt/_rels/presentation.xml.rels']
  let slidePaths: string[] = []
  if (pres && rels) {
    // Real slide order comes from presentation.xml, not from the file names.
    const relMap = new Map<string, string>()
    for (const m of strFromU8(rels).matchAll(/<Relationship\b[^>]*>/g)) {
      const id = /\bId="([^"]+)"/.exec(m[0])?.[1]
      const target = /\bTarget="([^"]+)"/.exec(m[0])?.[1]
      if (id && target) relMap.set(id, target.replace(/^\/?(ppt\/)?/, 'ppt/'))
    }
    for (const m of strFromU8(pres).matchAll(/<p:sldId\b[^>]*\br:id="([^"]+)"/g)) {
      const t = relMap.get(m[1])
      if (t) slidePaths.push(t)
    }
  }
  if (!slidePaths.length) {
    slidePaths = Object.keys(files)
      .filter((f) => /slides\/slide\d+\.xml$/.test(f))
      .sort((a, b) => parseInt(a.replace(/\D/g, '')) - parseInt(b.replace(/\D/g, '')))
  }
  const sections: string[] = []
  let n = 0
  for (const path of slidePaths) {
    const f = files[path]
    if (!f) continue
    n++
    const lines = paragraphsOf(strFromU8(f))
    if (!lines.length) continue // picture-only slide
    sections.push(`[Slide ${n}]\n${lines.join('\n')}`)
  }
  if (!sections.length) throw new Error('no text found on any slide (picture-only presentation)')
  const title = fileName.split(/[\\/]/).pop()!.replace(/\.[^.]+$/, '').replace(/_+/g, ' ').trim() || 'Presentation'
  return [{ title, text: sections.join('\n\n') }]
}

// ═══════════════════════════ RTF ═══════════════════════════

const SKIP_DEST = new Set(['fonttbl', 'colortbl', 'stylesheet', 'info', 'pict', 'object', 'header', 'footer', 'themedata', 'datastore', 'latentstyles', 'listtable', 'listoverridetable', 'rsidtbl', 'generator', 'xmlnstbl'])

/** Plain text from RTF (what EasyWorship stores lyrics as). Paragraph breaks become newlines. */
export function rtfToText(rtf: string, defaultCp = 1252): string {
  let out = ''
  const stack: { skip: boolean; uc: number }[] = []
  let skip = false
  let uc = 1
  let pendingSkipChars = 0
  const dec = (() => {
    try {
      return new TextDecoder(`windows-${defaultCp}`)
    } catch {
      return new TextDecoder('windows-1252')
    }
  })()
  let i = 0
  const n = rtf.length
  while (i < n) {
    const c = rtf[i]
    if (c === '{') {
      stack.push({ skip, uc })
      i++
      // {\*\dest …} and known destinations are ignored
      const m = /^\\(\*)?\\?([a-zA-Z]+)/.exec(rtf.slice(i, i + 40))
      if (m && (m[1] || SKIP_DEST.has(m[2]))) skip = true
    } else if (c === '}') {
      const s = stack.pop()
      if (s) {
        skip = s.skip
        uc = s.uc
      }
      i++
    } else if (c === '\\') {
      const nx = rtf[i + 1]
      if (nx === "'") {
        const hex = rtf.substr(i + 2, 2)
        i += 4
        if (pendingSkipChars > 0) {
          pendingSkipChars--
          continue
        }
        if (!skip && /^[0-9a-f]{2}$/i.test(hex)) out += dec.decode(Uint8Array.of(parseInt(hex, 16)))
      } else if (nx === '\\' || nx === '{' || nx === '}') {
        if (!skip) out += nx
        i += 2
      } else if (nx === '~') {
        if (!skip) out += '\u00a0'
        i += 2
      } else if (nx === '_') {
        if (!skip) out += '-'
        i += 2
      } else if (nx === '\n' || nx === '\r') {
        if (!skip) out += '\n'
        i += 2
      } else if (nx && /[a-zA-Z]/.test(nx)) {
        const m = /^\\([a-zA-Z]+)(-?\d+)? ?/.exec(rtf.slice(i, i + 40))!
        i += m[0].length
        const word = m[1]
        const num = m[2] !== undefined ? parseInt(m[2], 10) : undefined
        if (word === 'uc' && num !== undefined) uc = num
        else if (word === 'u' && num !== undefined) {
          if (!skip) out += String.fromCharCode(num < 0 ? num + 65536 : num)
          pendingSkipChars = uc
        } else if (!skip) {
          if (word === 'par' || word === 'line') out += '\n'
          else if (word === 'tab') out += ' '
          else if (word === 'emdash') out += '—'
          else if (word === 'endash') out += '–'
          else if (word === 'lquote') out += '‘'
          else if (word === 'rquote') out += '’'
          else if (word === 'ldblquote') out += '“'
          else if (word === 'rdblquote') out += '”'
          else if (word === 'bullet') out += '•'
        }
      } else {
        i += 2
      }
    } else if (c === '\r' || c === '\n') {
      i++
    } else {
      if (pendingSkipChars > 0) pendingSkipChars--
      else if (!skip) out += c
      i++
    }
  }
  return out
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

// ═══════════════════════════ EasyWorship ═══════════════════════════

export interface EwResult {
  songs: NewSong[]
  /** Human-readable layout of the databases (names and counts only, no lyrics) */
  diagnostic: string
}

const LABEL_LINE = /^(verse|chorus|pre[- ]?chorus|bridge|tag|intro|outro|ending|interlude|refrain|coda|instrumental)(\s*\d+)?\s*$/gim

const q = (s: string): string => `"${s.replace(/"/g, '""')}"`
const asText = (v: unknown): string => {
  if (v == null) return ''
  if (typeof v === 'string') return v
  if (v instanceof Uint8Array) return Buffer.from(v).toString('latin1')
  return String(v)
}

function describe(db: DatabaseSync, label: string): string {
  const lines = [`${label}:`]
  const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all() as { name: string }[]
  for (const t of tables) {
    const cols = (db.prepare(`PRAGMA table_info(${q(t.name)})`).all() as { name: string; type: string }[])
      .map((c) => `${c.name} ${c.type}`.trim())
      .join(', ')
    let count = '?'
    try {
      count = String((db.prepare(`SELECT COUNT(*) c FROM ${q(t.name)}`).get() as { c: number }).c)
    } catch {
      /* ignore */
    }
    lines.push(`  ${t.name} (${count} rows): ${cols}`)
  }
  return lines.join('\n')
}

const pick = (cols: string[], ...names: string[]): string | undefined =>
  names.map((n) => cols.find((c) => c.toLowerCase() === n)).find(Boolean)

/**
 * EasyWorship 6/7 keeps songs in two SQLite files: Songs.db (table "song": title, author, …)
 * and SongWords.db (table "word": song_id, words as RTF). Column names are looked up
 * rather than assumed, and a diagnostic of the real layout is always returned.
 */
export function readEasyWorship(songsDbPath: string, wordsDbPath: string): EwResult {
  const sdb = new DatabaseSync(songsDbPath, { readOnly: true })
  const wdb = new DatabaseSync(wordsDbPath, { readOnly: true })
  try {
    const diagnostic = [describe(sdb, 'Songs.db'), describe(wdb, 'SongWords.db')].join('\n')
    const colsOf = (db: DatabaseSync, t: string): string[] =>
      (db.prepare(`PRAGMA table_info(${q(t)})`).all() as { name: string }[]).map((c) => c.name)
    const tables = (db: DatabaseSync): string[] =>
      (db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as { name: string }[]).map((t) => t.name)

    const songTable = tables(sdb).find((t) => t.toLowerCase() === 'song')
    const wordTable = tables(wdb).find((t) => t.toLowerCase() === 'word')
    if (!songTable || !wordTable) return { songs: [], diagnostic }
    const sc = colsOf(sdb, songTable)
    const wc = colsOf(wdb, wordTable)
    const title = pick(sc, 'title', 'name')
    const author = pick(sc, 'author', 'authors')
    const idCol = pick(wc, 'song_id', 'songid')
    const words = pick(wc, 'words', 'lyrics', 'text')
    if (!title || !idCol || !words) return { songs: [], diagnostic }

    const wordsBySong = new Map<number, string>()
    for (const r of wdb.prepare(`SELECT ${q(idCol)} AS sid, ${q(words)} AS w FROM ${q(wordTable)}`).all() as { sid: number; w: unknown }[]) {
      if (!wordsBySong.has(r.sid)) wordsBySong.set(r.sid, asText(r.w))
    }
    const songs: NewSong[] = []
    const rows = sdb
      .prepare(`SELECT rowid AS rid, ${q(title)} AS t${author ? `, ${q(author)} AS a` : ''} FROM ${q(songTable)}`)
      .all() as { rid: number; t: unknown; a?: unknown }[]
    for (const r of rows) {
      const raw = wordsBySong.get(r.rid)
      if (raw === undefined) continue
      const plain = /^\s*\{\\rtf/.test(raw) ? rtfToText(raw) : raw.trim()
      // Lines that are only a section name ("Verse 1", "Chorus") become [Verse 1] markers.
      const text = plain.replace(LABEL_LINE, (m: string) => `[${m.trim()}]`)
      const t = asText(r.t).trim()
      if (!t || !text) continue
      const a = asText(r.a).trim()
      songs.push({ title: t, text, ...(a ? { author: a } : {}) })
    }
    return { songs, diagnostic }
  } finally {
    sdb.close()
    wdb.close()
  }
}

// ═══════════════ EasyWorship Bible files (.ewb, "EasyWorship Bible Text") ═══════════════
// Layout (worked out from the files themselves; the data is plain zlib, not encrypted):
//   header "EasyWorship Bible Text\x1a\x02", u32 0x3c, u32 0xe0 (record size), language at 0x20
//   66 book records of 0xe0 bytes; at 0x128 + i*0xe0: u32 offset, u32 0, u32 compressed length
//   each block inflates to "chapter:verse text" paragraphs separated by blank lines.
const EWB_NAMES: Record<string, string> = {
  amp: 'Amplified Bible', gnt: 'Good News Translation', msg: 'The Message', niv: 'New International Version',
  nkjv: 'New King James Version', nlt: 'New Living Translation', bibel2000: 'Bibel 2000 (Swedish)',
  esv: 'English Standard Version', nasb: 'New American Standard Bible'
}

export function isEwb(data: Uint8Array): boolean {
  return Buffer.from(data.subarray(0, 22)).toString('latin1') === 'EasyWorship Bible Text'
}

export function parseEwb(fileName: string, data: Uint8Array): { name: string; rows: import('./db').BibleRow[] } {
  const buf = Buffer.from(data.buffer, data.byteOffset, data.byteLength)
  if (!isEwb(data)) throw new Error('Not an EasyWorship Bible file.')
  const rows: import('./db').BibleRow[] = []
  const utf8 = new TextDecoder('utf-8', { fatal: true })
  const cp1252 = new TextDecoder('windows-1252')
  for (let i = 0; i < 66; i++) {
    const p = 0x128 + i * 0xe0
    if (p + 12 > buf.length) break
    const off = buf.readUInt32LE(p)
    const len = buf.readUInt32LE(p + 8)
    if (!off || !len || off + len > buf.length) continue
    let raw: Buffer
    try {
      raw = inflateSync(buf.subarray(off, off + len))
    } catch {
      continue
    }
    let text: string
    try {
      text = utf8.decode(raw)
    } catch {
      text = cp1252.decode(raw)
    }
    const book = BOOK_NAMES[i]
    const re = /^(\d+):(\d+)[ \t]+([\s\S]*?)(?=\r?\n\r?\n\d+:\d+[ \t]|\s*(?![\s\S]))/gm
    let m: RegExpExecArray | null
    while ((m = re.exec(text))) {
      const t = m[3].replace(/\s+/g, ' ').trim()
      if (t) rows.push({ book, chapter: +m[1], verse: +m[2], text: t })
    }
  }
  if (!rows.length) throw new Error('No verses could be read from this EasyWorship Bible file.')
  const base = fileName.split(/[\\/]/).pop()!.replace(/\.ewb$/i, '')
  return { name: EWB_NAMES[base.toLowerCase()] ?? base.toUpperCase(), rows }
}
