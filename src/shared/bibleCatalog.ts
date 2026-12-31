// Bibles that can be downloaded from GitHub inside the app. Only public-domain or freely
// distributable translations are listed; the file addresses were checked when this was written.
export interface CatalogEntry {
  id: string
  name: string
  lang: string
  url: string
  note?: string
}

const SM = 'https://raw.githubusercontent.com/scrollmapper/bible_databases/master/formats/json/'

export const BIBLE_CATALOG: CatalogEntry[] = [
  { id: 'kjva', name: 'King James Version with Apocrypha', lang: 'English', url: SM + 'KJVA.json', note: 'Includes the extra books' },
  { id: 'akjv', name: 'American King James Version', lang: 'English', url: SM + 'AKJV.json' },
  { id: 'webster', name: "Webster's Bible (1833)", lang: 'English', url: SM + 'Webster.json' },
  { id: 'rwebster', name: "Revised Webster Bible", lang: 'English', url: SM + 'RWebster.json' },
  { id: 'geneva', name: 'Geneva Bible (1599)', lang: 'English', url: SM + 'Geneva1599.json' },
  { id: 'wycliffe', name: 'Wycliffe Bible (c.1395)', lang: 'English', url: SM + 'Wycliffe.json' },
  { id: 'drc', name: 'Douay-Rheims (Challoner)', lang: 'English', url: SM + 'DRC.json', note: 'Includes the Catholic extra books' },
  { id: 'rotherham', name: "Rotherham's Emphasized Bible", lang: 'English', url: SM + 'Rotherham.json' },
  { id: 'acv', name: 'A Conservative Version', lang: 'English', url: SM + 'ACV.json', note: 'Freely distributed by its author' },
  { id: 'russynodal', name: 'Russian Synodal Bible', lang: 'Russian', url: SM + 'RusSynodal.json' }
]

/** Turns a normal GitHub page link into the raw file link, so people can paste what they see in the browser. */
export function toRawUrl(input: string): string {
  const u = input.trim()
  const m = u.match(/^https?:\/\/github\.com\/([^/]+)\/([^/]+)\/blob\/(.+)$/i)
  return m ? `https://raw.githubusercontent.com/${m[1]}/${m[2]}/${m[3]}` : u
}
