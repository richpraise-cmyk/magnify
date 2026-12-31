import type { NewSong } from './db'
import { rtfToText } from './importers2'

// Reader for EasyWorship 2009 (and older) song libraries: Paradox tables, Songs.DB + Songs.MB (memo file).
// Written from the public Paradox format description. Not yet checked against a real EasyWorship file,
// so every uncertain step has a fallback and the result always includes a diagnostic.

interface Field { name: string; type: number; size: number }
export interface Table { fields: Field[]; rows: Record<string, unknown>[]; note: string }

const u16 = (b: Uint8Array, o: number): number => b[o] | (b[o + 1] << 8)
const u32 = (b: Uint8Array, o: number): number => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0
const VALID_TYPES = new Set([1, 2, 3, 4, 5, 6, 9, 0x0c, 0x0d, 0x0e, 0x0f, 0x10, 0x11, 0x12, 0x13, 0x14, 0x15, 0x16])
const latin = (b: Uint8Array): string => new TextDecoder('windows-1252').decode(b)

function readFields(db: Uint8Array, n: number, recordSize: number): { fields: Field[]; descEnd: number } {
  for (const start of [0x78, 0x58]) {
    let ok = true
    let sum = 0
    const f: { type: number; size: number }[] = []
    for (let i = 0; i < n; i++) {
      const type = db[start + i * 2]
      const size = db[start + i * 2 + 1]
      if (!VALID_TYPES.has(type) || size === 0) { ok = false; break }
      sum += size
      f.push({ type, size })
    }
    if (ok && sum === recordSize) {
      return { fields: f.map((x) => ({ ...x, name: '' })), descEnd: start + n * 2 }
    }
  }
  throw new Error('field list not recognised')
}

function readNames(db: Uint8Array, from: number, headerSize: number, n: number, fields: Field[]): void {
  const strings: string[] = []
  let cur: number[] = []
  for (let i = from; i < Math.min(headerSize, db.length); i++) {
    if (db[i] === 0) {
      if (cur.length) strings.push(latin(Uint8Array.from(cur)))
      cur = []
    } else if (db[i] >= 32) cur.push(db[i])
    else cur = [] // pointer garbage
  }
  const text = strings.filter((s) => /^[\w .#/-]+$/.test(s))
  // field names are n consecutive strings; the table name / sort-order name may sit on either side
  let best = Math.max(0, text.length - n)
  const t = text.findIndex((s) => /^title$/i.test(s))
  if (t >= 0) best = Math.min(Math.max(0, t - 0), Math.max(0, text.length - n))
  for (let w = 0; w + n <= text.length; w++) {
    const win = text.slice(w, w + n)
    if (win.some((s) => /^title$/i.test(s))) { best = w; break }
  }
  for (let i = 0; i < n; i++) fields[i].name = text[best + i] ?? `field${i}`
}

function memoBlock(mb: Uint8Array, offset: number, idx: number, length: number): Uint8Array | null {
  const base = offset - idx
  const cands: number[] = []
  if (idx === 0xff) cands.push(base + 9, base + 3, base + 6)
  else {
    const type = mb[base]
    if (type === 3) {
      const entry = base + 12 + idx * 5
      cands.push(base + mb[entry] * 16, base + mb[entry] * 16 + 3)
    }
    cands.push(base + 9)
  }
  for (const c of cands) {
    if (c < 0 || c + length > mb.length) continue
    const chunk = mb.subarray(c, c + length)
    if (/^\s*\{\\rtf/.test(latin(chunk.subarray(0, 12)))) return chunk
  }
  // not RTF: accept first in-range candidate that is mostly printable text
  for (const c of cands) {
    if (c < 0 || c + length > mb.length) continue
    const chunk = mb.subarray(c, c + length)
    let ok = 0
    for (const x of chunk.subarray(0, 200)) if (x === 10 || x === 13 || x === 9 || (x >= 32 && x < 127)) ok++
    if (ok >= Math.min(200, length) * 0.9) return chunk
  }
  return null
}

export function readParadox(dbBytes: Uint8Array, mbBytes: Uint8Array | null): Table {
  const db = dbBytes
  const recordSize = u16(db, 0)
  const headerSize = u16(db, 2)
  const blockSize = db[5] * 1024
  const numFields = u16(db, 0x21)
  if (!recordSize || !headerSize || !blockSize || !numFields || numFields > 255) throw new Error('not a Paradox table')
  const { fields, descEnd } = readFields(db, numFields, recordSize)
  readNames(db, descEnd, headerSize, numFields, fields)

  const rows: Record<string, unknown>[] = []
  let memoMisses = 0
  for (let blk = headerSize; blk + 6 <= db.length; blk += blockSize) {
    const addData = (u16(db, blk + 4) << 16) >> 16
    if (addData < 0) continue
    const count = Math.floor(addData / recordSize) + 1
    for (let r = 0; r < count; r++) {
      let p = blk + 6 + r * recordSize
      if (p + recordSize > db.length) break
      const row: Record<string, unknown> = {}
      for (const f of fields) {
        const raw = db.subarray(p, p + f.size)
        p += f.size
        if (f.type === 1) {
          const z = raw.indexOf(0)
          row[f.name] = latin(z >= 0 ? raw.subarray(0, z) : raw).trim()
        } else if (f.type === 0x0c || f.type === 0x0d || f.type === 0x0e) {
          const leader = f.size - 10
          const ptr = raw.subarray(leader)
          const offset = u32(ptr, 0)
          const len = u32(ptr, 4)
          let data: Uint8Array | null = null
          if (len === 0) data = new Uint8Array(0)
          else if (len <= leader) data = raw.subarray(0, len)
          else if (mbBytes) data = memoBlock(mbBytes, offset, offset & 0xff, len)
          if (!data) { memoMisses++; row[f.name] = '' } else row[f.name] = latin(data)
        }
      }
      rows.push(row)
    }
  }
  return {
    fields, rows,
    note: `records ${rows.length}, memo reads failed ${memoMisses}`
  }
}

export interface EwLegacyResult { songs: NewSong[]; diagnostic: string }

const LABEL_LINE = /^(verse|chorus|pre[- ]?chorus|bridge|tag|intro|outro|ending|interlude|refrain|coda|instrumental)(\s*\d+)?\s*$/gim

export function readEasyWorship2009(dbBytes: Uint8Array, mbBytes: Uint8Array | null): EwLegacyResult {
  const t = readParadox(dbBytes, mbBytes)
  const diagnostic =
    `Songs.DB (Paradox): ${t.note}\n  fields: ` +
    t.fields.map((f) => `${f.name} (type 0x${f.type.toString(16)}, ${f.size})`).join(', ')
  const find = (...names: string[]): string | undefined =>
    t.fields.map((f) => f.name).find((n) => names.includes(n.toLowerCase()))
  const title = find('title')
  const author = find('author')
  const words = find('words', 'lyrics') ?? t.fields.find((f) => f.type === 0x0c || f.type === 0x0d || f.type === 0x0e)?.name
  const songs: NewSong[] = []
  if (!title || !words) return { songs, diagnostic }
  for (const r of t.rows) {
    const raw = String(r[words] ?? '')
    const plain = /^\s*\{\\rtf/.test(raw) ? rtfToText(raw) : raw.replace(/\r\n?/g, '\n').trim()
    const text = plain.replace(LABEL_LINE, (m: string) => `[${m.trim()}]`)
    const ti = String(r[title] ?? '').trim()
    if (!ti || !text) continue
    const a = author ? String(r[author] ?? '').trim() : ''
    songs.push({ title: ti, text, ...(a ? { author: a } : {}) })
  }
  return { songs, diagnostic }
}
