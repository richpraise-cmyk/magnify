import { soundCheck, youtubeChapters } from '../src/shared/soundcheck'
import { resolveTokens } from '../src/shared/tokens'
import { Library } from '../src/main/db'
import { parseSongFile, parseBibleFile } from '../src/main/importers'
import { parseReference, formatRef, suggestBooks, bibleAbbr } from '../src/shared/bible'
import { songToSlides } from '../src/shared/lyrics'
import { detectScripture, quoteScore, quoteMatch, famousMatch } from '../src/shared/spokenRef'
import { fmtClock } from '../src/shared/time'
import { parseRange } from '../src/main/mediaServe'
import { DEFAULT_VIDEO, videoPos } from '../src/shared/types'
import { parsePptx, rtfToText, readEasyWorship, parseEwb, isEwb } from '../src/main/importers2'
import { readEasyWorship2009 } from '../src/main/paradox'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { BIBLE_CATALOG, toRawUrl } from '../src/shared/bibleCatalog'
import assert from 'node:assert/strict'

let pass = 0
const t = (name: string, fn: () => void) => { try { fn(); pass++; console.log('ok  ', name) } catch (e: any) { console.log('FAIL', name, '\n   ', e.message); process.exitCode = 1 } }

const opensong = `<?xml version="1.0" encoding="UTF-8"?>
<song><title>Test Song &amp; More</title><author>A. Writer</author><presentation>V1 C V2 C</presentation>
<lyrics>[V1]
 First line of verse one
 Second line
.G    C
[C]
 Chorus line one
---
 Chorus line two
[V2]
 Verse two line</lyrics></song>`
t('OpenSong', () => {
  const [s] = parseSongFile('Test Song', opensong)
  assert.equal(s.title, 'Test Song & More'); assert.equal(s.author, 'A. Writer')
  assert.equal(s.order, 'Verse 1, Chorus, Verse 2, Chorus')
  assert.equal(s.text, '[Verse 1]\nFirst line of verse one\nSecond line\n\n[Chorus]\nChorus line one\nChorus line two\n\n[Verse 2]\nVerse two line')
  const slides = songToSlides({ id: 'x', title: s.title, text: s.text, order: s.order }, 2)
  assert.equal(slides.map((x) => x.label).join('|'), 'Verse 1|Chorus|Verse 2|Chorus')
})
t('OpenSong CDATA', () => {
  const [s] = parseSongFile('a', '<song><title><![CDATA[Café <Song>]]></title><lyrics><![CDATA[[V]\n line a\n line b]]></lyrics></song>')
  assert.equal(s.title, 'Café <Song>'); assert.equal(s.text, '[Verse]\nline a\nline b')
})
t('ChordPro', () => {
  const [s] = parseSongFile('x.cho', `{title: Test Cho}\n{artist: Some One}\n{start_of_verse}\n[G]Hello [C]world\nsecond [D]line\n{end_of_verse}\n{start_of_chorus}\nSing [G]loud\n{end_of_chorus}\n{comment: Bridge}\nBridge [Em]line`)
  assert.equal(s.title, 'Test Cho'); assert.equal(s.author, 'Some One')
  assert.equal(s.text, '[Verse 1]\nHello world\nsecond line\n\n[Chorus]\nSing loud\n\n[Bridge]\nBridge line')
})
t('SongSelect-style txt', () => {
  const [s] = parseSongFile('Great Is.txt', `Great Is Thy\n\nVerse 1\nLine one\nLine two\n\nChorus\nChorus one\nChorus two\n\nCCLI Song # 123\nWords and Music by Jane Doe\n© 2000 Some Publisher\nFor use solely with the SongSelect Terms of Use.`)
  assert.equal(s.title, 'Great Is Thy'); assert.equal(s.author, 'Jane Doe')
  assert.equal(s.text, '[Verse 1]\nLine one\nLine two\n\n[Chorus]\nChorus one\nChorus two')
})
t('Plain text uses file name', () => {
  const [s] = parseSongFile('My_Song.txt', 'line a\nline b\n\nline c')
  assert.equal(s.title, 'My Song'); assert.equal(s.text, 'line a\nline b\n\nline c')
})
t('Lumina JSON + usr rejected', () => {
  const list = parseSongFile('x.json', JSON.stringify({ songs: [{ title: 'A', text: '[Verse]\nx' }, { title: '', text: 'y' }] }))
  assert.equal(list.length, 1)
  assert.throws(() => parseSongFile('x.usr', 'hi'), /usr/)
})

t('Bible: thiagobodruk array', () => {
  const b = parseBibleFile('kjv.json', JSON.stringify([{ abbrev: 'gn', name: 'Genesis', chapters: [['In the beginning', 'And the earth']] }, { abbrev: 'ex', chapters: [['Now these']] }]))
  assert.deepEqual(b.rows.map((r) => `${r.book} ${r.chapter}:${r.verse}`), ['Genesis 1:1', 'Genesis 1:2', 'Exodus 1:1'])
})
t('Bible: books/chapters/verses', () => {
  const b = parseBibleFile('x.json', JSON.stringify({ translation: 'Test Ver', books: [{ name: 'John', chapters: [{ chapter: 3, verses: [{ verse: 16, text: 'For God so loved' }] }] }] }))
  assert.equal(b.name, 'Test Ver'); assert.equal(b.rows[0].book, 'John'); assert.equal(b.rows[0].verse, 16)
})
t('Bible: flat verses with numeric book', () => {
  const b = parseBibleFile('x.json', JSON.stringify({ verses: [{ book: 43, chapter: 3, verse: 16, text: 'For God' }, { book_name: 'Psalms', chapter: 23, verse: 1, text: 'The LORD' }] }))
  assert.deepEqual(b.rows.map((r) => r.book), ['John', 'Psalms'])
})
t('Bible: Lumina shape + text lines', () => {
  assert.equal(parseBibleFile('x.json', JSON.stringify({ name: 'L', data: { John: { 3: { 16: 'x' } } } })).rows.length, 1)
  const b = parseBibleFile('web.txt', 'John 3:16 For God so loved the world\n1 Cor 13:4  Love is patient\ngarbage line\nGenesis\t1\t1\tIn the beginning')
  assert.deepEqual(b.rows.map((r) => `${r.book} ${r.chapter}:${r.verse}`), ['John 3:16', '1 Corinthians 13:4', 'Genesis 1:1'])
  assert.throws(() => parseBibleFile('x.txt', 'nothing useful'), /No verses/)
})

const lib = new Library(':memory:')
t('DB: seeded sample Bible', () => {
  const bibles = lib.listBibles(); assert.equal(bibles.length, 1); assert.ok(bibles[0].verses > 20)
  assert.equal(lib.lookup('kjv-sample', parseReference('john 3:16-17')!).length, 2)
  assert.equal(lib.lookup('kjv-sample', parseReference('ps 23')!).length, 6)
  assert.match(lib.searchVerses('kjv-sample', 'shepherd want')[0].text, /shepherd/)
})
t('DB: songs insert, dedupe, rename, search ranking', () => {
  const r1 = lib.insertSongs([{ title: 'Amazing Light', text: '[Verse]\nshine bright' }, { title: 'Shine On', text: '[Verse]\nsomething else' }, { title: 'Other', text: '[Verse]\nthe amazing light of shine' }])
  assert.deepEqual(r1, { imported: 3, skipped: 0 })
  const r2 = lib.insertSongs([{ title: 'amazing light', text: '[Verse]\nSHINE bright!' }, { title: 'Amazing Light', text: '[Verse]\ndifferent words' }])
  assert.deepEqual(r2, { imported: 1, skipped: 1 })
  assert.ok(lib.listSongs().some((s) => s.title === 'Amazing Light (2)'))
  const hits = lib.searchSongs('amaz li').map((s) => s.title)
  assert.equal(hits[0].startsWith('Amazing Light'), true)   // title match ranks first
  assert.equal(hits.includes('Other'), true)                // lyric match still found
  assert.equal(lib.searchSongs('shin').length >= 3, true)   // prefix search
})
t('DB: edit + delete keep search in sync', () => {
  const s = lib.listSongs().find((x) => x.title === 'Shine On')!
  lib.saveSong({ ...s, title: 'Renamed Hymn' })
  assert.equal(lib.searchSongs('renamed')[0].id, s.id); assert.equal(lib.searchSongs('Shine On').some((x) => x.id === s.id), false)
  lib.deleteSong(s.id); assert.equal(lib.searchSongs('renamed').length, 0)
})
t('DB: import + replace a Bible, delete cascades', () => {
  lib.importBible('t1', 'Test', [{ book: 'John', chapter: 3, verse: 16, text: 'Hello world' }])
  lib.importBible('t1', 'Test', [{ book: 'John', chapter: 3, verse: 16, text: 'Replaced text' }])
  assert.equal(lib.listBibles().find((b) => b.id === 't1')!.verses, 1)
  assert.equal(lib.searchVerses('t1', 'replaced').length, 1); assert.equal(lib.searchVerses('t1', 'hello').length, 0)
  lib.deleteBible('t1'); assert.equal(lib.searchVerses('t1', 'replaced').length, 0)
})
t('DB: speed with 8,000 songs', () => {
  const big = new Library(':memory:')
  const words = 'grace mercy light love hope faith praise glory king savior cross river mountain fire spirit holy worship heaven earth peace'.split(' ')
  const rnd = (n: number) => Array.from({ length: n }, (_, i) => words[(i * 7 + n * 13 + i * i) % words.length]).join(' ')
  const songs = Array.from({ length: 8000 }, (_, i) => ({ title: `${words[i % 20]} ${words[(i * 3) % 20]} ${i}`, text: `[Verse 1]\n${rnd(6 + (i % 5))} ${i}\n${rnd(7)}\n\n[Chorus]\n${rnd(8)} ${i * 31}` }))
  let t0 = performance.now(); const r = big.insertSongs(songs); const ins = performance.now() - t0
  t0 = performance.now(); let n = 0; for (let i = 0; i < 50; i++) n += big.searchSongs('grace lig').length; const q = (performance.now() - t0) / 50
  t0 = performance.now(); big.listSongs(); const list = performance.now() - t0
  console.log(`     insert ${r.imported} songs: ${ins.toFixed(0)}ms | search: ${q.toFixed(1)}ms each | list all: ${list.toFixed(0)}ms`)
  assert.equal(r.imported, 8000); assert.ok(q < 50)
})

t('PowerPoint: text per slide, true slide order, entities, picture-only skipped', () => {
  const [s] = parsePptx('Sunday_Service.pptx', new Uint8Array(readFileSync(join(__dirname, '..', 'tests', 'fixtures', 'sample.pptx'))))
  assert.equal(s.title, 'Sunday Service')
  const secs = s.text.split('\n\n')
  assert.equal(secs.length, 3)
  assert.ok(secs[0].startsWith('[Slide 1]\nVerse 2'), secs[0])
  assert.ok(secs[1].includes('Amazing grace, how sweet the sound') && secs[1].includes('wretch like me & you'))
  assert.ok(secs[2].includes('Announcements <today>'))
  assert.throws(() => parsePptx('x.pptx', new Uint8Array([1, 2, 3])), /not a PowerPoint/)
  assert.equal(songToSlides({ id: 'p', title: s.title, text: s.text }, 4).length, 3)
})
t('RTF to text', () => {
  const rtf = String.raw`{\rtf1\ansi\deff0{\fonttbl{\f0 Arial;}}{\colortbl;\red0\green0\blue0;}{\*\generator x;}\pard\b Verse 1\b0\par Amazing gr\'e2ce \u8217?s line\line Second\par\par Chorus\par Caf\'e9 \u20320?\u22909? end}`
  const out = rtfToText(rtf)
  assert.equal(out, 'Verse 1\nAmazing grâce ’s line\nSecond\n\nChorus\nCafé 你好 end')
})
t('EasyWorship 6/7 SQLite: songs + RTF words, labels, blob words, diagnostic', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ew-'))
  const sdb = new DatabaseSync(join(dir, 'Songs.db'))
  sdb.exec('CREATE TABLE song (title TEXT, author TEXT, copyright TEXT, vendor_id TEXT); CREATE TABLE other(x)')
  sdb.prepare('INSERT INTO song VALUES (?,?,?,?)').run('How Great', 'C. Tomlin', '2004', '123')
  sdb.prepare('INSERT INTO song VALUES (?,?,?,?)').run('Blob Song', '', '', '')
  sdb.prepare('INSERT INTO song VALUES (?,?,?,?)').run('No Words', '', '', '')
  sdb.close()
  const wdb = new DatabaseSync(join(dir, 'SongWords.db'))
  wdb.exec('CREATE TABLE word (song_id INTEGER, words BLOB)')
  wdb.prepare('INSERT INTO word VALUES (?,?)').run(1, String.raw`{\rtf1\ansi{\fonttbl{\f0 Arial;}}\pard Verse 1\par The splendor of a King\par\par Chorus\par How great is our God}`)
  wdb.prepare('INSERT INTO word VALUES (?,?)').run(2, Buffer.from(String.raw`{\rtf1\ansi Line A\par Line B}`, 'latin1'))
  wdb.close()
  const r = readEasyWorship(join(dir, 'Songs.db'), join(dir, 'SongWords.db'))
  assert.equal(r.songs.length, 2)
  assert.equal(r.songs[0].title, 'How Great'); assert.equal(r.songs[0].author, 'C. Tomlin')
  assert.equal(r.songs[0].text, '[Verse 1]\nThe splendor of a King\n\n[Chorus]\nHow great is our God')
  assert.equal(r.songs[1].text, 'Line A\nLine B')
  assert.ok(r.diagnostic.includes('song (3 rows)') && r.diagnostic.includes('word (2 rows)'))
  const lib = new Library(':memory:'); lib.insertSongs(r.songs)
  assert.equal(lib.searchSongs('splendor king')[0].title, 'How Great')
})
t('EasyWorship: unknown layout returns diagnostic, no crash', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ew-'))
  new DatabaseSync(join(dir, 'Songs.db')).exec('CREATE TABLE tracks (a,b)')
  new DatabaseSync(join(dir, 'SongWords.db')).exec('CREATE TABLE w (a,b)')
  const r = readEasyWorship(join(dir, 'Songs.db'), join(dir, 'SongWords.db'))
  assert.equal(r.songs.length, 0); assert.ok(r.diagnostic.includes('tracks'))
})

// Synthetic Paradox table built from the public format description (NOT a real EasyWorship file).
function buildParadox(songs: { title: string; author: string; rtf: string }[]) {
  const LEAD = 20, memoSize = LEAD + 10, recSize = 40 + 30 + memoSize
  const names = ['Title', 'Author', 'Words']
  const nameBytes = Buffer.concat([Buffer.alloc(4 + 4 * 3 + 79), ...names.map((n) => Buffer.from(n + '\0', 'latin1')), Buffer.from('ANSI\0')])
  const headerSize = 0x800, blockSize = 1024 * 4
  const head = Buffer.alloc(headerSize)
  head.writeUInt16LE(recSize, 0); head.writeUInt16LE(headerSize, 2); head[4] = 0; head[5] = 4
  head.writeUInt32LE(songs.length, 6); head.writeUInt16LE(3, 0x21); head[0x39] = 5
  ;[[1, 40], [1, 30], [0x0c, memoSize]].forEach(([ty, sz], i) => { head[0x78 + i * 2] = ty; head[0x78 + i * 2 + 1] = sz })
  nameBytes.copy(head, 0x78 + 6)
  const mb = Buffer.alloc(0x2000)
  const block = Buffer.alloc(blockSize)
  block.writeInt16LE(songs.length * recSize - recSize, 4)
  let mbPos = 0x1000
  songs.forEach((sg, i) => {
    const rec = Buffer.alloc(recSize)
    rec.write(sg.title, 0, 'latin1'); rec.write(sg.author, 40, 'latin1')
    const data = Buffer.from(sg.rtf, 'latin1')
    data.copy(rec, 70, 0, Math.min(LEAD, data.length))
    if (data.length > LEAD) {
      let idx: number, off: number
      if (i === 0) { // type 2: single blob block
        off = mbPos + 0xff; idx = 0xff
        mb[mbPos] = 2; mb.writeUInt16LE(1, mbPos + 1); mb.writeUInt32LE(data.length, mbPos + 3); data.copy(mb, mbPos + 9)
        mbPos += 0x1000 // next block
      } else { // type 3: suballocated, entry 0
        idx = 0; off = 0x400
        mb[0x400] = 3; mb[0x400 + 12] = 4; mb[0x400 + 13] = Math.ceil(data.length / 16)
        data.copy(mb, 0x400 + 4 * 16)
      }
      rec.writeUInt32LE(off, 70 + LEAD); rec.writeUInt32LE(data.length, 70 + LEAD + 4)
    } else { rec.writeUInt32LE(0, 70 + LEAD); rec.writeUInt32LE(data.length, 70 + LEAD + 4) }
    rec.copy(block, 6 + i * recSize)
  })
  return { db: new Uint8Array(Buffer.concat([head, block])), mb: new Uint8Array(mb) }
}
t('EasyWorship 2009 Paradox (synthetic): fields, inline + memo blobs, RTF, labels', () => {
  const long = String.raw`{\rtf1\ansi{\fonttbl{\f0 Arial;}}\pard Verse 1\par Amazing gr\'e2ce how sweet\par\par Chorus\par Sing along now}`
  const long2 = String.raw`{\rtf1\ansi\pard Verse 1\par Second song first line\par\par Verse 2\par More words here please}`
  const f = buildParadox([
    { title: 'Amazing Grace', author: 'J. Newton', rtf: long },
    { title: 'Second Song', author: '', rtf: long2 },
    { title: 'Tiny', author: '', rtf: 'abc' }
  ])
  const r = readEasyWorship2009(f.db, f.mb)
  assert.equal(r.songs.length, 3, r.diagnostic)
  assert.equal(r.songs[0].title, 'Amazing Grace'); assert.equal(r.songs[0].author, 'J. Newton')
  assert.equal(r.songs[0].text, '[Verse 1]\nAmazing grâce how sweet\n\n[Chorus]\nSing along now')
  assert.ok(r.songs[1].text.startsWith('[Verse 1]\nSecond song') && r.songs[1].text.includes('[Verse 2]'))
  assert.equal(r.songs[2].text, 'abc')
  assert.ok(r.diagnostic.includes('Words'))
  assert.throws(() => readEasyWorship2009(new Uint8Array(200), null))
})

t('Bundled Bibles install (5 translations, 31,102 verses each) and search', () => {
  const lib = new Library(':memory:')
  const t0 = performance.now()
  const n = lib.seedBundled(join(__dirname, '..', 'resources', 'bibles'))
  console.log(`     seeded ${n} Bibles in ${(performance.now() - t0).toFixed(0)} ms`)
  assert.equal(n, 7)
  const list = lib.listBibles()
  assert.deepEqual(list.map((b) => b.id).sort(), ['asv', 'bbe', 'darby', 'dra', 'kjv', 'web', 'ylt'])
  assert.ok(list.every((b) => b.verses >= 31100 && b.verses <= 31300), JSON.stringify(list))
  const v = lib.lookup('kjv', parseReference('jn 3:16')!)
  assert.ok(v[0].text.startsWith('For God so loved'))
  assert.ok(lib.lookup('asv', parseReference('rev 22:21')!).length === 1)
  assert.ok(lib.lookup('ylt', parseReference('ps 23')!).length === 6)
  assert.equal(lib.seedBundled(join(__dirname, '..', 'resources', 'bibles')), 0)
})
t('Reference parsing is forgiving', () => {
  const cases: [string, string][] = [['jn 3:16', 'John 3:16'], ['john 3 16', 'John 3:16'], ['1cor 13', '1 Corinthians 13'], ['ps 23:1-3', 'Psalms 23:1-3'], ['Rom8.28', 'Romans 8:28'], ['jn3,16', 'John 3:16']]
  for (const [i, o] of cases) { const r = parseReference(i); assert.ok(r, i); assert.equal(formatRef(r!), o, i) }
  for (const b of ['John', 'Job', 'Joel', 'Jonah', 'Joshua']) assert.ok(suggestBooks('jo').includes(b), b)
  assert.ok(suggestBooks('rev').includes('Revelation'))
})
t('Bible download format (scrollmapper shape) parses; GitHub page links become raw links', () => {
  const raw = readFileSync(join(__dirname, '..', 'tests', 'fixtures', 'scrollmapper-shape.json'), 'utf8')
  const p = parseBibleFile('Darby.json', raw)
  assert.ok(p.rows.length > 50 && p.rows[0].book === 'Genesis' && p.rows[0].chapter === 1 && p.rows[0].verse === 1, JSON.stringify(p.rows[0]))
  assert.equal(toRawUrl('https://github.com/a/b/blob/master/x/y.json'), 'https://raw.githubusercontent.com/a/b/master/x/y.json')
  assert.equal(BIBLE_CATALOG.filter((c) => !c.url.startsWith('https://')).length, 0)
})
t('Book names: Roman numerals and long names', () => {
  assert.equal(parseReference('II Kings 2:11')?.book, '2 Kings')
  assert.equal(parseReference('I Samuel 17')?.book, '1 Samuel')
  assert.equal(parseReference('First John 4:8')?.book, '1 John')
  assert.equal(parseReference('Revelation of John 22:21')?.book, 'Revelation')
  assert.equal(parseReference('III John 2')?.book, '3 John')
})

t('EasyWorship .ewb Bible files (zlib blocks, UTF-8 or Windows-1252) are read', () => {
  const { deflateSync } = require('node:zlib')
  const buf = Buffer.alloc(0x128 + 66 * 0xe0)
  buf.write('EasyWorship Bible Text\x1a\x02', 0, 'latin1')
  const books: Record<number, Buffer> = {
    0: Buffer.from('1:1 In the beginning.\r\n\r\n1:2 Dark deep\r\nline two.', 'utf8'),
    42: Buffer.from('3:16 S\xe5 \xe4lskade Gud', 'latin1')
  }
  let at = buf.length
  const parts: Buffer[] = []
  for (const [i, raw] of Object.entries(books)) {
    const z: Buffer = deflateSync(raw)
    buf.writeUInt32LE(at, 0x128 + +i * 0xe0)
    buf.writeUInt32LE(z.length, 0x128 + +i * 0xe0 + 8)
    parts.push(z); at += z.length
  }
  const file = new Uint8Array(Buffer.concat([buf, ...parts]))
  assert.ok(isEwb(file))
  const p = parseEwb('niv.ewb', file)
  assert.equal(p.name, 'New International Version')
  assert.equal(p.rows.length, 3)
  assert.equal(p.rows[1].text, 'Dark deep line two.')
  assert.deepEqual([p.rows[2].book, p.rows[2].chapter, p.rows[2].verse, p.rows[2].text], ['John', 3, 16, 'Så älskade Gud'])
})

t('Media server understands Range requests; video position follows the clock', () => {
  assert.equal(parseRange(null, 1000), null)
  assert.deepEqual(parseRange('bytes=0-99', 1000), { start: 0, end: 99 })
  assert.deepEqual(parseRange('bytes=900-', 1000), { start: 900, end: 999 })
  assert.deepEqual(parseRange('bytes=-100', 1000), { start: 900, end: 999 })
  assert.deepEqual(parseRange('bytes=0-5000', 1000), { start: 0, end: 999 })
  assert.equal(parseRange('bytes=2000-', 1000), 'bad')
  const c = { ...DEFAULT_VIDEO, at: 1000, pos: 5 }
  assert.equal(videoPos(c, 0, 4000), 8)
  assert.equal(videoPos(c, 10, 8000), 2) // looped
  assert.equal(videoPos({ ...c, loop: false }, 10, 20000), 10) // stops at the end
  assert.equal(videoPos({ ...c, playing: false }, 10, 20000), 5) // paused
})

t('Countdown clock formats minutes and hours', () => {
  assert.equal(fmtClock(75), '01:15')
  assert.equal(fmtClock(0), '00:00')
  assert.equal(fmtClock(5400), '1:30:00')
  assert.equal(fmtClock(3600 * 2 + 65), '2:01:05')
})

t('Spoken scripture detection', () => {
  const d = (x: string, ctx?: { book: string; chapter: number }) => {
    const r = detectScripture(x, ctx)
    return r && `${r.ref.book} ${r.ref.chapter}${r.ref.start != null ? ':' + r.ref.start : ''}${r.ref.end ? '-' + r.ref.end : ''}`
  }
  assert.equal(d('please turn with me to john chapter three verse sixteen'), 'John 3:16')
  assert.equal(d('open your bibles to romans eight twenty eight'), 'Romans 8:28')
  assert.equal(d('first corinthians chapter thirteen verses four to seven'), '1 Corinthians 13:4-7')
  assert.equal(d('psalm one hundred and nineteen verse one hundred five'), 'Psalms 119:105')
  assert.equal(d('psalm twenty three'), 'Psalms 23')
  assert.equal(d('second timothy three sixteen'), '2 Timothy 3:16')
  assert.equal(d('the gospel according to matthew chapter 5 verse 3'), 'Matthew 5:3')
  assert.equal(d('Genesis 1:1'), 'Genesis 1:1')
  assert.equal(d('Isaiah fifty three five'), 'Isaiah 53:5')
  assert.equal(d('song of solomon two four'), 'Song of Solomon 2:4')
  assert.equal(d('third john verse four'), null) // no chapter number
  // later mention wins
  assert.equal(d('we read john three sixteen but now go to ephesians two eight'), 'Ephesians 2:8')
  // everyday words must not trigger
  assert.equal(d('i want to mark my words and take job seriously, acts of kindness'), null)
  assert.equal(d('we will meet at three o clock on sunday'), null)
  // recogniser slips in the book name
  assert.equal(d('habakuk chapter two verse four'), 'Habakkuk 2:4')
  assert.equal(d('zephaniah three seventeen'), 'Zephaniah 3:17')
  // follow-ups use the book already in play
  const ctx = { book: 'John', chapter: 3 }
  assert.equal(d('now look at verse seventeen', ctx), 'John 3:17')
  assert.equal(d('verses 17 to 19', ctx), 'John 3:17-19')
  assert.equal(d('go to chapter four verse two', ctx), 'John 4:2')
  assert.equal(d('verse seventeen'), null) // nothing in play, so nothing to guess
  // a dropped book name must not be swapped for the old one
  assert.equal(d('first thirteen verse four', ctx), null)
  assert.equal(d('turn to chapter two verse eight and then verse twelve', ctx), null)
  assert.equal(detectScripture('verse seventeen', ctx)?.assumed, true)
  const q = quoteScore('for god so loved the world that he gave his only begotten son', 'For God so loved the world, that he gave his only begotten Son, that whosoever believeth in him')
  assert.ok(q.score > 0.9 && q.matched >= 6)
  assert.ok(quoteScore('we had pizza after church', 'For God so loved the world').score < 0.3)
})

{
  const base = { songs: [], media: [{ id: 'a', name: 'Loop', kind: 'video' as const, file: 'a.mp4' }], missingFiles: ['a.mp4'], bgId: null, logoId: null, outputOpen: true, stageOpen: true, listening: true, serviceMinutes: 30 }
  const sched = [
    { id: '1', type: 'text' as const, title: 'Welcome', linesPerSlide: 0, text: 'Hi', bgId: 'media:a', minutes: 20 },
    { id: '2', type: 'text' as const, title: 'Sermon', linesPerSlide: 0, text: 'Point', minutes: 20 }
  ]
  const r = soundCheck({ ...base, schedule: sched })
  t('soundcheck: missing media blocks', () => assert.ok(r.some((i) => i.level === 'block' && /missing/.test(i.title))))
  t('soundcheck: plan over length warns', () => assert.ok(r.some((i) => i.level === 'warn' && /Plan is 40 min/.test(i.title))))
  t('soundcheck: clean service is ready', () => assert.ok(soundCheck({ ...base, missingFiles: [], serviceMinutes: 60, schedule: sched }).every((i) => i.level === 'ok')))
  t('tokens: countdown', () => { const n = new Date(); n.setHours(9, 0, 0, 0); assert.equal(resolveTokens(['{countdown 09:05}'], n.getTime())[0], '05:00') })
  t('chapters need 3 items', () => {
    assert.equal(youtubeChapters([{ title: 'A', at: 0 }, { title: 'B', at: 60000 }]), '')
    assert.ok(youtubeChapters([{ title: 'A', at: 0 }, { title: 'B', at: 60000 }, { title: 'C', at: 3700000 }]).includes('1:01:40 C'))
  })
}

const J316 = 'For God so loved the world, that he gave his only begotten Son, that whosoever believeth in him should not perish, but have everlasting life.'
const R88 = 'But God commendeth his love toward us, in that, while we were yet sinners, Christ died for us.'
t('quote: exact KJV words match strongly', () => assert.ok(quoteMatch('for god so loved the world that he gave his only begotten son', J316).score > 0.85))
t('quote: modern wording (NIV style) still matches', () => assert.ok(quoteMatch('for god so loved the world that he gave his one and only son that whoever believes in him shall not perish', J316).score > 0.7))
t('quote: commentary before the verse is ignored', () => assert.ok(quoteMatch('now church listen carefully to this because it is the heart of the gospel for god so loved the world that he gave his only son', J316).score > 0.7))
t('quote: loose paraphrase still ranks the right verse higher', () => assert.ok(quoteMatch('god loved the world so much he gave his only son so that everyone who believes will not perish', J316).score > quoteMatch('god loved the world so much he gave his only son so that everyone who believes will not perish', R88).score))
t('quote: ordinary preaching does not match', () => assert.ok(quoteMatch('we are going to take an offering this morning and then the choir will come and minister to us', J316).score < 0.5))
t('bible abbreviations', () => {
  assert.equal(bibleAbbr('new-international-version', 'New International Version'), 'NIV')
  assert.equal(bibleAbbr('the-message', 'The Message'), 'MSG')
  assert.equal(bibleAbbr('kjv', 'King James Version'), 'KJV')
  assert.equal(bibleAbbr('good-news-translation'), 'GNT')
})
const top = (x: string) => famousMatch(x)[0] && `${famousMatch(x)[0].book} ${famousMatch(x)[0].chapter}:${famousMatch(x)[0].verse}`
t('famous: partial quote in a long sentence', () => assert.equal(top('and you know brother that all things work together for good for those who are called'), 'Romans 8:28'))
t('famous: short exact phrase', () => assert.equal(top('david said the lord is my shepherd and he meant it'), 'Psalms 23:1'))
t('famous: mid-verse words', () => assert.equal(top('they shall mount up with wings like eagles'), 'Isaiah 40:31'))
t('famous: chatter is not a verse', () => assert.equal(famousMatch('we are going to have the offering and then the choir will minister today').length, 0))
console.log(`\n${pass} checks passed`)
