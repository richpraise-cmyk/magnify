import type { Background, MediaFile, Theme } from './types'

// Fonts are bundled with the app (see main.tsx) so they work offline on any computer.
export const FONTS: { label: string; css: string }[] = [
  { label: 'Inter', css: "'Inter Variable', system-ui, sans-serif" },
  { label: 'Montserrat', css: "'Montserrat Variable', system-ui, sans-serif" },
  { label: 'Oswald', css: "'Oswald Variable', Impact, sans-serif" },
  { label: 'Playfair Display', css: "'Playfair Display Variable', Georgia, serif" },
  { label: 'Lora', css: "'Lora Variable', Georgia, serif" }
]
const F = (label: string): string => FONTS.find((f) => f.label === label)!.css

const base: Omit<Theme, 'id' | 'name' | 'defaultBg'> = {
  font: F('Inter'),
  weight: 700,
  italic: false,
  color: '#ffffff',
  align: 'center',
  vAlign: 'center',
  maxFontPx: 120,
  lineHeight: 1.16,
  letterSpacing: 0,
  shadow: 'soft',
  uppercase: false,
  bar: false,
  padX: 150,
  padY: 100,
  anim: 'rise'
}

export const BUILTIN_THEMES: Theme[] = [
  { ...base, id: 'modern', name: 'Modern', defaultBg: 'aurora', builtin: true },
  {
    ...base, id: 'impact', name: 'Impact', defaultBg: 'embers', builtin: true,
    font: F('Oswald'), weight: 600, uppercase: true, letterSpacing: 0.02, lineHeight: 1.06,
    shadow: 'strong', maxFontPx: 150, anim: 'zoom'
  },
  {
    ...base, id: 'scripture', name: 'Scripture', defaultBg: 'cathedral', builtin: true,
    font: F('Lora'), weight: 500, color: '#fbf1dc', align: 'left', maxFontPx: 100,
    padX: 210, lineHeight: 1.3, anim: 'fade'
  },
  {
    ...base, id: 'elegant', name: 'Elegant', defaultBg: 'sunset', builtin: true,
    font: F('Playfair Display'), weight: 600, italic: true, color: '#fff7ea', lineHeight: 1.22,
    anim: 'fade'
  },
  {
    ...base, id: 'deep', name: 'Deep', defaultBg: 'deepsea', builtin: true,
    font: F('Montserrat'), weight: 700, letterSpacing: 0.005, anim: 'rise'
  },
  {
    ...base, id: 'starry', name: 'Starry', defaultBg: 'stars', builtin: true,
    font: F('Montserrat'), weight: 600, anim: 'fade'
  },
  {
    ...base, id: 'clean', name: 'Clean Light', defaultBg: 'paper', builtin: true,
    color: '#0f172a', shadow: 'none', anim: 'rise'
  },
  {
    ...base, id: 'lowerthird', name: 'Lower Third', defaultBg: 'chroma', builtin: true,
    align: 'left', vAlign: 'bottom', maxFontPx: 64, bar: true, padX: 120, padY: 90, shadow: 'none',
    anim: 'rise'
  }
]

export const BUILTIN_BACKGROUNDS: Background[] = [
  {
    id: 'midnight', name: 'Midnight', kind: 'css', builtin: true,
    css: 'radial-gradient(ellipse at 50% 30%, #1d2b57 0%, #0b1226 70%)'
  },
  { id: 'aurora', name: 'Aurora', kind: 'css', builtin: true, animated: true, className: 'bg-orbs aurora' },
  { id: 'deepsea', name: 'Deep Sea', kind: 'css', builtin: true, animated: true, className: 'bg-orbs deepsea' },
  { id: 'sunset', name: 'Sunset', kind: 'css', builtin: true, animated: true, className: 'bg-orbs sunset' },
  { id: 'violet', name: 'Violet Haze', kind: 'css', builtin: true, animated: true, className: 'bg-orbs violet' },
  { id: 'embers', name: 'Embers', kind: 'css', builtin: true, animated: true, className: 'bg-embers' },
  { id: 'stars', name: 'Starfield', kind: 'css', builtin: true, animated: true, className: 'bg-stars' },
  {
    id: 'cathedral', name: 'Cathedral Light', kind: 'css', builtin: true,
    css: 'radial-gradient(ellipse 70% 60% at 50% -10%, rgba(245,215,138,.38) 0%, transparent 65%), linear-gradient(180deg, #1b1510 0%, #0a0806 100%)'
  },
  { id: 'paper', name: 'Paper', kind: 'css', builtin: true, css: 'linear-gradient(180deg, #ffffff 0%, #e9edf4 100%)' },
  { id: 'black', name: 'Black', kind: 'css', builtin: true, css: '#000' },
  { id: 'chroma', name: 'Green screen', kind: 'css', builtin: true, css: '#00b140' }
]

/** Address of an imported media file (served by the app's custom protocol). */
export const mediaUrl = (file: string): string => `lumina-media://media/${encodeURIComponent(file)}`

export function mediaToBackground(m: MediaFile): Background {
  if (m.kind === 'live') return { id: `media:${m.id}`, name: m.name, kind: 'live', source: m.source, file: m.file, animated: true }
  return {
    id: `media:${m.id}`,
    name: m.name,
    kind: m.kind === 'video' ? 'video' : 'image',
    url: mediaUrl(m.file),
    file: m.file,
    fit: m.fit,
    animated: m.kind === 'video'
  }
}

export const FALLBACK_THEME = BUILTIN_THEMES[0]
export const FALLBACK_BG = BUILTIN_BACKGROUNDS[0]
