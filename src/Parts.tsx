import { useEffect, useRef, type ReactNode } from 'react'
import { locale, useLang, useT } from './lib/ui.tsx'

/** A heading that takes the focus when a new step replaces the button that was pressed, so screen readers follow. */
export function Title({ children, className }: { children: ReactNode; className?: string }) {
  const h = useRef<HTMLHeadingElement>(null)
  useEffect(() => { if (!document.activeElement || document.activeElement === document.body) h.current?.focus({ preventScroll: true }) }, [])
  return <h1 ref={h} tabIndex={-1} className={className}>{children}</h1>
}
/** The big count: a ring that fills, and a number that flips over like a calendar page. */
export const Tally = ({ n, of, share, quiet = false }: { n: number; of: string; share: number; quiet?: boolean }) => <div className="tally" data-quiet={quiet}>
  <svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="54" /><circle className="fill" cx="60" cy="60" r="54" pathLength="100" strokeDasharray={`${Math.min(1, share) * 100} 100`} /></svg>
  <p><b key={n} className="flip">{n}</b><span>{of}</span></p></div>
export const Stamp = () => <svg className="stamp" viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="54" /><circle cx="60" cy="60" r="46" /><path d="M36 62l17 17 32-38" /></svg>
/** One page of the wall calendar. */
export function Leaf({ children, className = '' }: { children: ReactNode; className?: string }) { return <div className={`leaf ${className}`}><div className="bind" aria-hidden="true" />{children}</div> }
export function DateLine({ at = new Date() }: { at?: Date }) {
  const l = locale(useLang())
  return <p className="date"><b>{at.getDate()}</b><span>{at.toLocaleDateString(l, { weekday: 'long' })}<br />{at.toLocaleDateString(l, { month: 'long' })}</span></p>
}
export function Steps({ now, names }: { now: number; names: string[] }) {
  const t = useT()
  return <ol className="stepper" aria-label={t(`Step ${now + 1} of ${names.length}`, `${names.length} में से चरण ${now + 1}`)}>{names.map((n, i) => <li key={n} data-on={i <= now} aria-current={i === now ? 'step' : undefined}><b aria-hidden="true">{i < now ? '✓' : i + 1}</b>{n}</li>)}</ol>
}
/** Plus and minus, because typing a number is fiddly. */
export function Count({ value, set }: { value: number; set: (n: number) => void }) {
  const t = useT(), to = (n: number) => set(Math.min(50, Math.max(1, Math.round(n))))
  return <div className="count"><button type="button" onClick={() => to(value - 1)} disabled={value <= 1} aria-label={t('One less', 'एक कम')}>−</button>
    <label><span className="sr">{t('How many times?', 'कितनी बार?')}</span><input type="number" inputMode="numeric" min={1} max={50} required value={value || ''} onChange={e => set(Math.min(50, Math.max(0, Math.round(+e.target.value))))} /></label><span aria-hidden="true">{t('times', 'बार')}</span>
    <button type="button" onClick={() => to(value + 1)} disabled={value >= 50} aria-label={t('One more', 'एक ज़्यादा')}>+</button></div>
}
/** The camera screens cover the whole page, so what is underneath must not be reachable. */
export function useCover() {
  useEffect(() => {
    const top = document.querySelector<HTMLElement>('.top'); document.documentElement.classList.add('covered'); if (top) top.inert = true
    return () => { document.documentElement.classList.remove('covered'); if (top) top.inert = false }
  }, [])
}
/** The free database sleeps when nobody uses it, so the first visit can take several seconds. After four, say so. */
export function Opening() { const t = useT(); return <div role="status"><p>{t('Opening…', 'खुल रहा है…')}</p><p className="late">{t('The server was asleep. It is waking up, a few seconds more.', 'सर्वर सो रहा था। जाग रहा है, कुछ सेकंड और।')}</p></div> }
