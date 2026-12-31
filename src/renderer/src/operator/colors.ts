// Section colors (like the color-coded groups in pro tools) so a song's structure is readable at a glance.
const PALETTE: [RegExp, string][] = [
  [/verse/i, '#60a5fa'],
  [/pre/i, '#2dd4bf'],
  [/chorus|refrain/i, '#fbbf24'],
  [/bridge/i, '#a78bfa'],
  [/tag|outro|ending|coda/i, '#f472b6'],
  [/intro|interlude/i, '#fb923c']
]

export function sectionColor(label: string, kind: string): string {
  if (kind === 'scripture') return '#4ade80'
  if (kind === 'text') return '#94a3b8'
  for (const [re, c] of PALETTE) if (re.test(label)) return c
  return '#94a3b8'
}
