import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'

/** A button that opens a floating panel; closes when you click elsewhere. */
export function Popover({
  trigger,
  children,
  align = 'left'
}: {
  trigger: (open: boolean, toggle: () => void) => ReactNode
  children: (close: () => void) => ReactNode
  align?: 'left' | 'right'
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const pop = useRef<HTMLDivElement>(null)
  // Keep the panel fully inside the window, wherever its button is.
  useLayoutEffect(() => {
    const el = pop.current
    if (!open || !el) return
    el.style.transform = ''
    const r = el.getBoundingClientRect()
    const m = 8
    let dx = 0
    if (r.right > window.innerWidth - m) dx = window.innerWidth - m - r.right
    if (r.left + dx < m) dx = m - r.left
    if (dx) el.style.transform = `translateX(${Math.round(dx)}px)`
  })
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])
  return (
    <div className="pop-wrap" ref={ref}>
      {trigger(open, () => setOpen((o) => !o))}
      {open && <div ref={pop} className={`popover ${align}`}>{children(() => setOpen(false))}</div>}
    </div>
  )
}
