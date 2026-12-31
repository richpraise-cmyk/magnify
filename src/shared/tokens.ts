// Live tokens inside slide text: {countdown 10:30} counts down to that clock time today, {time} is the clock.
import { fmtClock } from './time'

export const hasTokens = (lines: string[]): boolean => lines.some((l) => /\{(countdown|time)\b[^}]*\}/i.test(l))

export function resolveTokens(lines: string[], now: number): string[] {
  const d = new Date(now)
  return lines.map((l) =>
    l
      .replace(/\{countdown\s+(\d{1,2}):(\d{2})\s*\}/gi, (_m, h: string, m: string) => {
        const t = new Date(now)
        t.setHours(Number(h), Number(m), 0, 0)
        return fmtClock(Math.max(0, Math.ceil((t.getTime() - now) / 1000)))
      })
      .replace(/\{time\}/gi, d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }))
  )
}
