// Three colour themes for the interface and the projector logo screen. The product name and logo are always Magnify.

export type BrandId = 'selah' | 'anthem' | 'beacon'

export interface Brand {
  id: BrandId
  name: string
  tagline: string
  swatch: [string, string, string]
}

export const BRANDS: Brand[] = [
  { id: 'selah', name: 'Midnight Gold', tagline: 'The Magnify classic. Navy and gold.', swatch: ['#12182b', '#e9a93a', '#ffe29a'] },
  { id: 'anthem', name: 'Violet Coral', tagline: 'Bold and energetic. Violet and coral.', swatch: ['#1c1226', '#ff5a8a', '#ff9a6b'] },
  { id: 'beacon', name: 'Deep Teal', tagline: 'Calm and clear. Teal and amber.', swatch: ['#0d2227', '#f4b942', '#2ec4b6'] }
]

export const DEFAULT_BRAND: BrandId = 'selah'
export const brandOf = (id?: string): Brand => BRANDS.find((b) => b.id === id) ?? BRANDS[0]
