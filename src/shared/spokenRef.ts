// Turns what someone SAYS ("turn to john chapter three verse sixteen") into a Bible reference.
// Pure functions, no audio here: the speech recogniser hands us text, this finds scripture in it.
import { BOOK_NAMES, findBook, type ParsedRef } from './bible'
import { FAMOUS } from './famous'

export interface Detection {
  ref: ParsedRef
  /** 0..1 */
  confidence: number
  kind: 'reference' | 'verse-only' | 'quote'
  /** the book was not spoken: we assumed the one already in play */
  assumed?: boolean
  /** the words that triggered it, for display */
  heard: string
  /** the Bible whose wording matched (quotes only) */
  bibleId?: string
  /** other verses it could be (quotes only) */
  alts?: ParsedRef[]
}
export interface SpokenContext {
  book: string
  chapter: number
}

const UNITS: Record<string, number> = {
  zero: 0, oh: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
  ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17,
  eighteen: 18, nineteen: 19
}
const TENS: Record<string, number> = { twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 }
const ORDINAL: Record<string, number> = {
  first: 1, second: 2, third: 3, '1st': 1, '2nd': 2, '3rd': 3, i: 1, ii: 2, iii: 3
}

type Tok = { t: string; n?: number }

/** words -> tokens, with runs of number words merged ("twenty three" -> 23, "one hundred nineteen" -> 119). */
function tokenize(text: string): Tok[] {
  const words = text
    .toLowerCase()
    .replace(/(\d+)\s*[:.]\s*(\d+)\s*[-–—]\s*(\d+)/g, '$1 colon $2 to $3')
    .replace(/(\d+)\s*[:.]\s*(\d+)/g, '$1 colon $2')
    .replace(/[^a-z0-9\s'-]/g, ' ')
    .replace(/-/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
  const out: Tok[] = []
  for (let i = 0; i < words.length; i++) {
    const w = words[i]
    if (/^\d+$/.test(w)) { out.push({ t: w, n: parseInt(w, 10) }); continue }
    if (w === 'a' && words[i + 1] === 'hundred') { words[i] = 'one'; i--; continue }
    if (w in TENS) {
      let n = TENS[w]
      const nx = words[i + 1]
      if (nx && nx in UNITS && UNITS[nx] >= 1 && UNITS[nx] <= 9) { n += UNITS[nx]; i++ }
      out.push({ t: String(n), n })
      continue
    }
    if (w in UNITS) {
      let n = UNITS[w]
      if (words[i + 1] === 'hundred' && n >= 1 && n <= 9) {
        n *= 100
        i++
        if (words[i + 1] === 'and') i++
        const a = words[i + 1]
        if (a && a in TENS) {
          n += TENS[a]
          i++
          const b = words[i + 1]
          if (b && b in UNITS && UNITS[b] >= 1 && UNITS[b] <= 9) { n += UNITS[b]; i++ }
        } else if (a && a in UNITS) {
          n += UNITS[a]
          i++
        }
      }
      out.push({ t: String(n), n })
      continue
    }
    out.push({ t: w })
  }
  return out
}

const FILLER = new Set(['the', 'book', 'of', 'gospel', 'according', 'to', 'epistle', 'letter', 'paul', 'pauls', 'saint', 'st'])

function lev(a: string, b: string): number {
  const m = a.length
  const n = b.length
  const d: number[] = Array.from({ length: n + 1 }, (_, j) => j)
  for (let i = 1; i <= m; i++) {
    let prev = d[0]
    d[0] = i
    for (let j = 1; j <= n; j++) {
      const tmp = d[j]
      d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1))
      prev = tmp
    }
  }
  return d[n]
}

// Words a recogniser tends to produce for book names. Kept small and obvious.
const SOUNDS: Record<string, string> = {
  psalm: 'Psalms', psalms: 'Psalms', some: 'Psalms', sams: 'Psalms', salms: 'Psalms',
  revelations: 'Revelation', apocalypse: 'Revelation', roman: 'Romans', galatian: 'Galatians',
  ephesian: 'Ephesians', philippian: 'Philippians', colossian: 'Colossians', hebrew: 'Hebrews',
  proverb: 'Proverbs', lamentation: 'Lamentations', ecclesiastes: 'Ecclesiastes', songs: 'Song of Solomon',
  deuteronomy: 'Deuteronomy', matthews: 'Matthew', jeremiah: 'Jeremiah', isaiah: 'Isaiah', ezekiel: 'Ezekiel'
}

interface BookHit { book: string; end: number; exact: boolean }

/** Book name starting at token i (handles "first john", "1 corinthians", "song of solomon"). */
function bookAt(toks: Tok[], i: number): BookHit | null {
  let j = i
  while (j < toks.length && FILLER.has(toks[j].t) && j - i < 3) j++
  let num = 0
  const first = toks[j]
  if (!first) return null
  if (first.n && first.n >= 1 && first.n <= 3 && first.t.length === 1) { num = first.n; j++ }
  else if (first.t in ORDINAL && !['i'].includes(first.t)) { num = ORDINAL[first.t]; j++ }
  else if (first.t === 'ii' || first.t === 'iii') { num = ORDINAL[first.t]; j++ }
  const w = toks[j]
  if (!w || w.n !== undefined) return null
  // multi-word: "song of solomon", "song of songs"
  if (w.t === 'song' && (toks[j + 1]?.t === 'of') && ['solomon', 'songs'].includes(toks[j + 2]?.t)) {
    return { book: 'Song of Solomon', end: j + 3, exact: true }
  }
  const raw = num ? `${num} ${w.t}` : w.t
  const direct = findBook(raw) ?? (SOUNDS[w.t] && !num ? SOUNDS[w.t] : null)
  if (direct) {
    // Books that need a number: only the numbered ones when a number was spoken
    if (!num && /^\d /.test(direct)) return null
    return { book: direct, end: j + 1, exact: true }
  }
  if (w.t.length >= 5) {
    let best: string | null = null
    let bestD = 99
    for (const name of BOOK_NAMES) {
      const base = name.replace(/^\d\s/, '').toLowerCase()
      if (!!num !== /^\d\s/.test(name)) continue
      if (num && parseInt(name, 10) !== num) continue
      const d = lev(w.t, base)
      if (d < bestD) { bestD = d; best = name }
    }
    if (best && bestD <= Math.max(1, Math.floor(w.t.length / 5))) return { book: best, end: j + 1, exact: false }
  }
  return null
}

const isNum = (t?: Tok): boolean => !!t && t.n !== undefined
const VERSE_WORDS = new Set(['verse', 'verses', 'vs', 'colon', 'versus'])
const RANGE_WORDS = new Set(['to', 'through', 'thru', 'until', 'dash'])

/** Find the most recent scripture mention in a piece of speech. */
export function detectScripture(text: string, ctx?: SpokenContext | null): Detection | null {
  const toks = tokenize(text)
  let found: Detection | null = null
  for (let i = 0; i < toks.length; i++) {
    const b = bookAt(toks, i)
    if (!b) continue
    let k = b.end
    if (toks[k]?.t === 'chapter' || toks[k]?.t === 'chapters') k++
    const hadChapterWord = toks[k - 1]?.t === 'chapter'
    if (!isNum(toks[k])) continue
    const chapter = toks[k].n!
    k++
    let start: number | undefined
    let end: number | undefined
    let m = k
    if (VERSE_WORDS.has(toks[m]?.t ?? '')) m++
    if (isNum(toks[m]) && (m > k || !hadChapterWord || true)) {
      start = toks[m].n!
      m++
      if (RANGE_WORDS.has(toks[m]?.t ?? '') && isNum(toks[m + 1])) { end = toks[m + 1].n!; m += 2 }
    }
    if (chapter < 1 || chapter > 150 || (start != null && (start < 1 || start > 176))) continue
    if (end != null && end <= (start ?? 0)) end = undefined
    const heard = toks.slice(i, m).map((t) => t.t).join(' ')
    const confidence = (start != null ? 0.95 : 0.65) - (b.exact ? 0 : 0.2)
    found = { ref: { book: b.book, chapter, start, end }, confidence, kind: 'reference', heard }
    i = m - 1
  }
  if (found) return found

  // "verse 17", "chapter 4 verse 2" with a book already in play. Only trusted when the sentence is
  // short and contains nothing else numeric, so a missed book name is not silently replaced by the old one.
  if (ctx) {
    const nums = toks.filter((t) => t.n !== undefined).length
    const ordinalBeforeNumber = toks.some((t, i) => ['first', 'second', 'third'].includes(t.t) && isNum(toks[i + 1]))
    if (!ordinalBeforeNumber) {
      for (let i = toks.length - 1; i >= 0; i--) {
        if (toks[i].t === 'chapter' && isNum(toks[i + 1])) {
          const m = i + 2
          let start: number | undefined
          if (VERSE_WORDS.has(toks[m]?.t ?? '') && isNum(toks[m + 1])) start = toks[m + 1].n
          if (nums > (start != null ? 2 : 1)) break
          return { ref: { book: ctx.book, chapter: toks[i + 1].n!, start }, confidence: 0.4, kind: 'verse-only', assumed: true, heard: toks.slice(i).map((x) => x.t).join(' ') }
        }
      }
      for (let i = toks.length - 1; i >= 0; i--) {
        const t = toks[i].t
        if ((t === 'verse' || t === 'verses') && isNum(toks[i + 1])) {
          const start = toks[i + 1].n!
          let end: number | undefined
          if (RANGE_WORDS.has(toks[i + 2]?.t ?? '') && isNum(toks[i + 3])) end = toks[i + 3].n
          if (start < 1 || start > 176 || nums > (end ? 2 : 1)) break
          return { ref: { book: ctx.book, chapter: ctx.chapter, start, end: end && end > start ? end : undefined }, confidence: 0.55, kind: 'verse-only', assumed: true, heard: `verse ${start}${end ? ` to ${end}` : ''}` }
        }
      }
    }
  }
  return null
}

// ───────── quoted scripture ("for God so loved the world…") ─────────
const STOP = new Set('the and that for with unto thee thou thy his him her they them there their this have from were what when will shall which into upon your you are but not all was out who has had been than then also over'.split(' '))
export const contentWords = (text: string): string[] =>
  text.toLowerCase().replace(/[^a-z\s']/g, ' ').split(/\s+/).filter((w) => w.length >= 3 && !STOP.has(w))

/** Score how well spoken words match one verse: fraction of spoken content words found in the verse, in order. */
export function quoteScore(spoken: string, verse: string): { score: number; matched: number } {
  const sw = contentWords(spoken)
  if (!sw.length) return { score: 0, matched: 0 }
  const vw = new Set(contentWords(verse))
  const matched = sw.filter((w) => vw.has(w)).length
  return { score: matched / sw.length, matched }
}


// ───────── better quote matching (v19) ─────────
/** A light stemmer so "loved", "loves" and "loveth" all become "lov". */
export function stem(w: string): string {
  let x = w.toLowerCase()
  for (const suf of ['eth', 'est', 'ing', 'ed', 'es', 'ly', 's', 'e']) {
    if (x.length - suf.length >= 3 && x.endsWith(suf)) { x = x.slice(0, -suf.length); break }
  }
  return x
}
export const stemmed = (text: string): string[] => contentWords(text).map(stem)

export interface QuoteHit { score: number; matched: number; /** share of ALL spoken words found in the verse (used to tell translations apart) */ full: number }

/**
 * How well does a stretch of speech match one verse? Commentary around the quote is ignored: we look for the
 * best run of spoken words. Words that match count, and so do pairs of words that sit side by side in the verse.
 */
export function quoteMatch(spoken: string, verse: string, wt?: (stem: string) => number): QuoteHit {
  const sw = stemmed(spoken)
  const vw = stemmed(verse)
  if (sw.length < (wt ? 3 : 4) || vw.length < 4) return { score: 0, matched: 0, full: 0 }
  const vset = new Set(vw)
  const vpairs = new Set(vw.slice(1).map((w, i) => `${vw[i]} ${w}`))
  let best: QuoteHit = { score: 0, matched: 0, full: sw.filter((w) => vset.has(w)).length / sw.length }
  const maxL = Math.min(sw.length, 16)
  for (let L = Math.min(wt ? 3 : 5, sw.length); L <= maxL; L++) {
    for (let i = 0; i + L <= sw.length; i++) {
      const win = sw.slice(i, i + L)
      const hit = win.map((w) => vset.has(w))
      if (!hit[0] || !hit[L - 1]) continue // a quote starts and ends on matching words
      const matched = hit.filter(Boolean).length
      const pairs = win.slice(1).filter((w, k) => vpairs.has(`${win[k]} ${w}`)).length
      const pairRatio = pairs / (L - 1)
      let precision = matched / L
      let strength = Math.sqrt(matched / 6)
      if (wt) {
        // rare words count for more than common ones, so a short quote of distinctive words is still caught
        const total = win.reduce((a, w) => a + wt(w), 0)
        const got = win.reduce((a, w, k) => a + (hit[k] ? wt(w) : 0), 0)
        if (matched < 3 || got < 14) continue
        // chance matches of a few common-ish words are not quotes: the words must also sit together as in the verse
        if (matched < 4 && pairs < 2) continue
        if (pairs === 0 && matched < 5) continue
        precision = got / total
        strength = Math.sqrt(got / 24)
      } else if (matched < 4) continue
      // longer runs of matching words are stronger evidence than short ones
      const score = (0.7 * precision + 0.3 * Math.min(1, pairRatio * 2)) * Math.min(1, strength)
      if (score > best.score) best = { score, matched, full: best.full }
    }
  }
  return best
}

// ───────── famous verses mentioned in passing ─────────
let famousStems: { book: string; chapter: number; verse: number; stems: string[]; phrase: string; exact: boolean }[] | null = null

/**
 * Spots well-known verses by their memorable words, even when only a part is said or a few words differ
 * ("the Lord is my shepherd", "all things work together for good"). Returns the strongest matches first.
 */
export function famousMatch(spoken: string): { book: string; chapter: number; verse: number; score: number }[] {
  famousStems ??= FAMOUS.map(([book, chapter, verse, phrase]) => ({ book, chapter, verse, phrase, stems: stemmed(phrase.replace(/^!/, '')), exact: phrase.startsWith('!') }))
  const sw = stemmed(spoken)
  if (sw.length < 2) return []
  const out: { book: string; chapter: number; verse: number; score: number }[] = []
  for (const f of famousStems) {
    if (f.exact) {
      // short, unmistakable phrases must be said exactly (no stray words)
      for (let i = 0; i + f.stems.length <= sw.length; i++) {
        if (f.stems.every((w, k) => sw[i + k] === w)) { out.push({ book: f.book, chapter: f.chapter, verse: f.verse, score: 0.86 }); break }
      }
      continue
    }
    // a run of its memorable words, in order, with at most one stray word between them
    let top = 0
    for (let st = 0; st + 3 <= f.stems.length && st <= 4; st++) {
      const need = f.stems.slice(st, st + 5)
      for (let i = 0; i < sw.length; i++) {
        if (sw[i] !== need[0]) continue
        let k = 1, j = i + 1, gap = 0
        while (k < need.length && j < sw.length && gap <= 1) {
          if (sw[j] === need[k]) { k++; gap = 0 } else gap++
          j++
        }
        if (k >= 3 && k >= Math.min(need.length, 4)) top = Math.max(top, k)
      }
    }
    if (top) out.push({ book: f.book, chapter: f.chapter, verse: f.verse, score: Math.min(0.93, 0.74 + 0.05 * top) })
  }
  return out.sort((a, b) => b.score - a.score).slice(0, 3)
}
