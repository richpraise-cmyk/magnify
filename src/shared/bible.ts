// Bible lookup: reference parsing ("jn 3:16-18") and keyword search.
// Data format is sparse so a tiny sample or a full 66-book Bible works the same way.

export type BibleData = Record<string, Record<number, Record<number, string>>>

export interface Bible {
  id: string
  name: string
  data: BibleData
}

// [canonical name, ...aliases]. Aliases are matched with spaces and dots removed.
const BOOKS: string[][] = [
  ['Genesis', 'gen', 'gn'], ['Exodus', 'exo', 'ex', 'exod'], ['Leviticus', 'lev', 'lv'],
  ['Numbers', 'num', 'nu', 'nm'], ['Deuteronomy', 'deut', 'dt'], ['Joshua', 'josh', 'jos'],
  ['Judges', 'judg', 'jdg'], ['Ruth', 'ru'], ['1 Samuel', '1sam', '1sa', '1sm'],
  ['2 Samuel', '2sam', '2sa', '2sm'], ['1 Kings', '1ki', '1kgs'], ['2 Kings', '2ki', '2kgs'],
  ['1 Chronicles', '1chr', '1ch'], ['2 Chronicles', '2chr', '2ch'], ['Ezra', 'ezr'],
  ['Nehemiah', 'neh'], ['Esther', 'est', 'esth'], ['Job', 'jb'], ['Psalms', 'ps', 'psa', 'psalm', 'pslm'],
  ['Proverbs', 'prov', 'pro', 'prv'], ['Ecclesiastes', 'eccl', 'ecc', 'eccles'],
  ['Song of Solomon', 'song', 'sos', 'songofsongs', 'sng'], ['Isaiah', 'isa'],
  ['Jeremiah', 'jer'], ['Lamentations', 'lam'], ['Ezekiel', 'ezek', 'eze'], ['Daniel', 'dan', 'dn'],
  ['Hosea', 'hos'], ['Joel', 'jl'], ['Amos', 'am'], ['Obadiah', 'obad', 'ob'], ['Jonah', 'jon'],
  ['Micah', 'mic'], ['Nahum', 'nah'], ['Habakkuk', 'hab'], ['Zephaniah', 'zeph', 'zep'],
  ['Haggai', 'hag'], ['Zechariah', 'zech', 'zec'], ['Malachi', 'mal'],
  ['Matthew', 'matt', 'mt'], ['Mark', 'mk', 'mrk'], ['Luke', 'lk', 'luk'], ['John', 'jn', 'joh'],
  ['Acts', 'act', 'ac'], ['Romans', 'rom', 'rm'], ['1 Corinthians', '1cor', '1co'],
  ['2 Corinthians', '2cor', '2co'], ['Galatians', 'gal'], ['Ephesians', 'eph'],
  ['Philippians', 'phil', 'php'], ['Colossians', 'col'], ['1 Thessalonians', '1thess', '1th'],
  ['2 Thessalonians', '2thess', '2th'], ['1 Timothy', '1tim', '1ti'], ['2 Timothy', '2tim', '2ti'],
  ['Titus', 'tit'], ['Philemon', 'phlm', 'phm'], ['Hebrews', 'heb'], ['James', 'jas', 'jm'],
  ['1 Peter', '1pet', '1pe', '1pt'], ['2 Peter', '2pet', '2pe', '2pt'], ['1 John', '1jn', '1jo'],
  ['2 John', '2jn', '2jo'], ['3 John', '3jn', '3jo'], ['Jude', 'jud'], ['Revelation', 'rev', 'rv', 'revelationofjohn', 'revelations', 'apocalypse']
]

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')

export const BOOK_NAMES: string[] = BOOKS.map((b) => b[0])

/** "jn", "1 cor", "Psalm" -> canonical book name, or null. */
export function findBook(input: string): string | null {
  // "I Samuel", "II Kings", "First John" -> "1 Samuel", "2 Kings", "1 John"
  const prefixed = input
    .trim()
    .replace(/^(iii|ii|i)\.?\s+/i, (m) => ({ i: '1 ', ii: '2 ', iii: '3 ' })[m.replace(/[.\s]/g, '').toLowerCase()] ?? m)
    .replace(/^(first|second|third)\s+/i, (m) => ({ first: '1 ', second: '2 ', third: '3 ' })[m.trim().toLowerCase() as 'first'] ?? m)
  const key = norm(prefixed)
  if (!key) return null
  for (const [name, ...aliases] of BOOKS) {
    if (norm(name) === key || aliases.includes(key)) return name
  }
  const matches = BOOKS.filter(([name]) => norm(name).startsWith(key))
  return matches.length === 1 ? matches[0][0] : null
}

/** Books whose name (or a short form) starts with what was typed: "jo" -> John, 1 John … */
export function suggestBooks(input: string, max = 8): string[] {
  const key = norm(input)
  if (!key) return []
  const out: string[] = []
  for (const [name, ...aliases] of BOOKS) {
    if (norm(name).startsWith(key) || aliases.some((a) => a.startsWith(key))) out.push(name)
  }
  return out.slice(0, max)
}

export interface ParsedRef {
  book: string
  chapter: number
  start?: number
  end?: number
}

/** "john 3:16", "jn3:16-18", "1 cor 13", "ps 23" -> structured reference, or null. */
export function parseReference(input: string): ParsedRef | null {
  const m = input
    .trim()
    .match(/^((?:[1-3]\s*)?[a-z][a-z .]*?)\s*(\d+)(?:\s*[:.,]\s*|\s+)?(?:(\d+)(?:\s*[-–]\s*(\d+))?)?$/i)
  if (!m) return null
  const book = findBook(m[1])
  if (!book) return null
  const start = m[3] ? parseInt(m[3], 10) : undefined
  const end = m[4] ? parseInt(m[4], 10) : undefined
  return { book, chapter: parseInt(m[2], 10), start, end }
}

export function formatRef(r: ParsedRef): string {
  if (r.start == null) return `${r.book} ${r.chapter}`
  if (r.end == null || r.end === r.start) return `${r.book} ${r.chapter}:${r.start}`
  return `${r.book} ${r.chapter}:${r.start}-${r.end}`
}


const KNOWN_ABBR: Record<string, string> = {
  'new international version': 'NIV', 'new king james version': 'NKJV', 'king james version': 'KJV', 'new living translation': 'NLT',
  'the message': 'MSG', 'amplified bible': 'AMP', 'good news translation': 'GNT', 'american standard version': 'ASV',
  'world english bible': 'WEB', 'young\'s literal translation': 'YLT', 'bible in basic english': 'BBE', 'douay-rheims': 'DRA',
  'english standard version': 'ESV', 'new american standard bible': 'NASB', 'christian standard bible': 'CSB', 'darby bible': 'DARBY'
}
/** A short label for a Bible, shown beside the reference: "NIV", "KJV"… */
export function bibleAbbr(id: string, name?: string): string {
  const n = (name ?? '').toLowerCase().replace(/\(.*?\)/g, '').trim()
  if (KNOWN_ABBR[n]) return KNOWN_ABBR[n]
  if (id.length <= 6) return id.toUpperCase()
  const words = (name ?? id.replace(/-/g, ' ')).replace(/\(.*?\)/g, '').split(/\s+/).filter((w) => /^[A-Za-z]/.test(w) && !['the', 'of', 'bible', 'a'].includes(w.toLowerCase()))
  const init = words.map((w) => w[0].toUpperCase()).join('')
  return init.length >= 2 && init.length <= 6 ? init : (name ?? id).slice(0, 6).toUpperCase()
}
