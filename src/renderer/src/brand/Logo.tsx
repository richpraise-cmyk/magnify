import { createContext, useContext, useId } from 'react'
import type { BrandId } from '@shared/brands'

/** The colour theme used by everything drawn inside this tree (operator window, or the projector). */
export const BrandContext = createContext<BrandId>('selah')
export const useBrand = (): BrandId => useContext(BrandContext)

/** The Magnify mark: a lens with an M inside. Same mark in every colour theme. */
export function Logo({ size = 28, mono }: { brand?: BrandId; size?: number; mono?: boolean }) {
  const id = useId().replace(/:/g, '')
  const stroke = mono ? 'currentColor' : `url(#mg${id})`
  return (
    <svg width={size} height={size} viewBox="40 40 420 420" aria-hidden>
      {!mono && (
        <defs>
          <linearGradient id={`mg${id}`} x1="60" y1="40" x2="450" y2="450" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#FFE08A" />
            <stop offset=".5" stopColor="#F7A93B" />
            <stop offset="1" stopColor="#EC6A3E" />
          </linearGradient>
        </defs>
      )}
      <circle cx="214" cy="214" r="148" fill="none" stroke={stroke} strokeWidth="36" />
      <path d="M338 338 L438 438" stroke={stroke} strokeWidth="58" strokeLinecap="round" />
      <path d="M136 276V164L214 244L292 164V276" fill="none" stroke={mono ? 'currentColor' : '#FFF3D4'} strokeWidth="30" strokeLinecap="round" strokeLinejoin="round" />
      {!mono && <path d="M118 176A104 104 0 0 1 176 118" fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="10" strokeLinecap="round" />}
    </svg>
  )
}
