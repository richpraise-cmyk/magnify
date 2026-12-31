// Turns recogniser text into suggestions. It NEVER puts anything on the projector: a match only
// appears in the Preview, and the operator presses Go live (or Enter) to confirm.
import { detectScripture, contentWords, quoteMatch, type Detection, type SpokenContext } from '@shared/spokenRef'
import { formatRef, parseReference } from '@shared/bible'
import { useApp } from '../store'

let ctx: (SpokenContext & { at: number }) | null = null
let settle: ReturnType<typeof setTimeout> | undefined
const recent = new Map<string, number>()
const REPEAT_MS = 25_000
let lineId = 0
const buffer: { t: string; at: number }[] = []

function fire(d: Detection): void {
  const key = formatRef(d.ref)
  const now = Date.now()
  if ((recent.get(key) ?? 0) + REPEAT_MS > now) return
  recent.set(key, now)
  ctx = { book: d.ref.book, chapter: d.ref.chapter, at: now }
  void useApp.getState().suggestScripture(d)
}

type QM = Awaited<ReturnType<typeof window.lumina.bibleQuote>>
/** A quote is shown at once when the evidence is strong; weaker guesses wait in the "Maybe" row. */
function sort(ms: QM, interim: boolean): { strong: QM[number] | null; maybe: QM } {
  const ok = ms.filter((m) => !onScreen(m))
  const top = ok[0]
  const strong = top && (interim ? top.score >= 0.85 && (top.matched ?? 0) >= 5 : (top.score >= 0.85 && (top.matched ?? 0) >= 5) || (top.score >= 0.7 && (top.matched ?? 0) >= 6)) ? top : null
  return { strong, maybe: ok.filter((m) => m !== strong && m.score >= 0.62).slice(0, 3) }
}
function setMaybe(ms: QM): void {
  if (!ms.length) return
  useApp.setState({ maybe: ms.map((m) => ({ ref: { book: m.book, chapter: m.chapter, start: m.verse }, bibleId: m.bible, pct: Math.round(m.score * 100), at: Date.now() })) })
}

let lastStep = 0
/** "next verse" / "previous verse" spoken: show the neighbouring verse in Preview (never straight on screen). */
function voiceStep(text: string): boolean {
  const t = text.toLowerCase()
  const dir = /\b(next verse|following verse|read the next verse)\b/.test(t) ? 1 : /\b(previous verse|verse before|go back one verse|last verse again)\b/.test(t) ? -1 : 0
  if (!dir || Date.now() - lastStep < 3000) return false
  const s = useApp.getState()
  const live = s.live && s.schedule.find((i) => i.id === s.live!.itemId)
  const target = (s.suggestion && s.schedule.find((i) => i.id === s.suggestion!.itemId)) || (live && live.type === 'scripture' ? live : null)
  if (!target?.scripture) return false
  lastStep = Date.now()
  void s.stepVerse(target.id, dir as 1 | -1, target.id === s.live?.itemId)
  return true
}

/** The verse we expect to hear next: the one after the verse on screen or suggested. */
function expectedNext(): { book: string; chapter: number; verse: number } | undefined {
  const st = useApp.getState()
  if (!st.listenAuto) return undefined
  const live = st.live && st.schedule.find((i) => i.id === st.live!.itemId)
  const it = (st.suggestion && st.schedule.find((i) => i.id === st.suggestion!.itemId)) || (live && live.type === 'scripture' ? live : null)
  const sc = it?.scripture
  const base = sc ? parseReference(sc.reference) : null
  if (!sc || !base || !sc.verses.length) return undefined
  return { book: base.book, chapter: base.chapter, verse: sc.verses[sc.verses.length - 1].n + 1 }
}

/** Is this verse already the one on screen? Then hearing it again is not news. */
function onScreen(m: { book: string; chapter: number; verse: number }): boolean {
  const st = useApp.getState()
  const live = st.live && st.schedule.find((i) => i.id === st.live!.itemId)
  const base = live?.scripture ? parseReference(live.scripture.reference) : null
  if (!live?.scripture || !base) return false
  return base.book === m.book && base.chapter === m.chapter && live.scripture.verses.some((v) => v.n === m.verse)
}

let quoteBusy = false
let lastInterimQuote = 0
/** A quote can be recognised before the sentence ends: check the words so far a couple of times a second. */
function earlyQuote(interim: string): void {
  if (quoteBusy || Date.now() - lastInterimQuote < 600) return
  const joined = [...buffer.map((b) => b.t), interim].join(' ').split(/\s+/).slice(-40).join(' ')
  if (contentWords(joined).length < 5) return
  quoteBusy = true
  lastInterimQuote = Date.now()
  void (async () => {
    const ms = await window.lumina.bibleQuote(useApp.getState().bibleId, joined, expectedNext())
    const { strong: m } = sort(ms, true)
    if (!m) return
    fire({ ref: { book: m.book, chapter: m.chapter, start: m.verse }, confidence: Math.min(0.95, m.score), kind: 'quote', bibleId: m.bible, heard: joined.split(/\s+/).slice(-14).join(' '), alts: ms.slice(1).filter((x) => x.score >= 0.62).map((x) => ({ book: x.book, chapter: x.chapter, start: x.verse })) })
  })().finally(() => { quoteBusy = false })
}

export function resetListening(): void {
  clearTimeout(settle)
  ctx = null
  recent.clear()
  buffer.length = 0
  useApp.setState({ transcript: [], maybe: [] })
}

/** Called for every piece of text the recogniser produces. */
export function onHeard(text: string, final: boolean): void {
  {
    const tr = useApp.getState().transcript
    const last = tr[tr.length - 1]
    const next = last && !last.final ? [...tr.slice(0, -1), { ...last, text, final }] : [...tr, { id: ++lineId, text, final }]
    useApp.setState({ heard: text, transcript: next.slice(-40) })
  }
  if (final && voiceStep(text)) return
  const fresh = ctx && Date.now() - ctx.at < 5 * 60_000 ? ctx : null
  const det = detectScripture(text, fresh)
  clearTimeout(settle)
  if (det) {
    if (final) fire(det)
    else {
      // a reference said in the middle of a sentence: wait until the words stop changing
      settle = setTimeout(() => {
        if (useApp.getState().heard === text) fire(det)
      }, 450)
    }
    return
  }
  // No reference spoken: maybe the verse itself is being quoted. Look at the last few sentences together,
  // because a verse often arrives split across two pauses.
  if (!final) earlyQuote(text)
  if (final) {
    buffer.push({ t: text, at: Date.now() })
    while (buffer.length && (buffer.length > 4 || Date.now() - buffer[0].at > 25_000)) buffer.shift()
    const joined = buffer.map((b) => b.t).join(' ').split(/\s+/).slice(-40).join(' ')
    if (contentWords(joined).length >= 4) {
      void window.lumina.bibleQuote(useApp.getState().bibleId, joined, expectedNext()).then((ms) => {
        const { strong: m, maybe } = sort(ms, false)
        if (!m) return setMaybe(maybe.length ? maybe : ms.filter((x) => x.score >= 0.62 && !onScreen(x)).slice(0, 3))
        fire({
          ref: { book: m.book, chapter: m.chapter, start: m.verse },
          confidence: Math.min(0.95, m.score),
          kind: 'quote',
          bibleId: m.bible,
          heard: joined.split(/\s+/).slice(-14).join(' '),
          alts: ms.slice(1).filter((x) => x.score >= 0.62).map((x) => ({ book: x.book, chapter: x.chapter, start: x.verse }))
        })
        useApp.setState({ maybe: [] })
        buffer.length = 0
      })
    }
  }
}
