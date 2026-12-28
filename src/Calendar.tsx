import { useState } from 'react'
import type { Session } from './lib/api.ts'
import { today } from './lib/plan.ts'
import { locale, useLang, useT } from './lib/ui.tsx'

/** `done`: finished sets. `part`: the same, but a half-done set counts as half. */
export type Day = { done: number; part: number; pain: boolean; chair: boolean }
export const byDay = (s: Session[]) => s.reduce<Record<string, Day>>((all, x) => {
  const b = x.body, d = (all[b.day] ??= { done: 0, part: 0, pain: false, chair: false })
  // The weekly test is not one of the day's exercises.
  if (b.chair) d.chair = true; else { if (b.stop === 'done') d.done++; d.part += b.stop === 'done' ? 1 : Math.min(1, b.n / (b.target || 1)) }
  if (b.stop === 'pain') d.pain = true
  return all
}, {})
/** The wall calendar: an ink circle fills as the day's exercises are done, and becomes a tick when all are. Press a day to see it. */
export function Calendar({ days, goal, picked, pick, now = new Date() }: { days: Record<string, Day>; goal: number; picked: string; pick: (day: string) => void; now?: Date }) {
  const t = useT(), lang = useLang(), [back, setBack] = useState(0), shown = new Date(now.getFullYear(), now.getMonth() - back, 1), y = shown.getFullYear(), m = shown.getMonth(), key = today(now)
  const first = shown.getDay(), last = new Date(y, m + 1, 0).getDate()
  const week = Array.from({ length: 7 }, (_, i) => new Date(2023, 0, 1 + i)) // 1 January 2023 was a Sunday
  return <figure className="leaf calendar"><div className="bind" aria-hidden="true" />
    <figcaption><button type="button" onClick={() => setBack(back + 1)} disabled={back >= 2} aria-label={t('Earlier month', 'पिछला महीना')}>‹</button><span aria-live="polite">{shown.toLocaleDateString(locale(lang), { month: 'long' })} <em>{y}</em></span><button type="button" onClick={() => setBack(back - 1)} disabled={back === 0} aria-label={t('Later month', 'अगला महीना')}>›</button></figcaption>
    <table><thead><tr>{week.map((d, i) => <th key={i} scope="col" abbr={d.toLocaleDateString(locale(lang), { weekday: 'long' })}>{d.toLocaleDateString(locale(lang), { weekday: 'short' })}</th>)}</tr></thead>
      <tbody>{Array.from({ length: Math.ceil((first + last) / 7) }, (_, w) => <tr key={w}>{week.map((_, i) => {
        const n = w * 7 + i - first + 1; if (n < 1 || n > last) return <td key={i} />
        const id = today(new Date(y, m, n)), d = days[id], full = !!d && d.done >= goal, share = d ? Math.min(1, d.part / goal) : 0
        const text = d ? `${full ? t('all done', 'सब किया') : d.part ? t(`${d.done} of ${goal} finished`, `${goal} में से ${d.done} पूरे`) : d.chair ? t('chair test', 'कुर्सी जाँच') : t('started', 'शुरू किया')}${d.pain ? t(', stopped for pain', ', दर्द से रुके') : ''}` : ''
        return <td key={i} className={id === key ? 'today' : ''}>{d ? <button type="button" aria-pressed={id === picked} data-pain={d.pain} onClick={() => pick(id)}><b>{n}</b>
          {d.chair && !d.part ? <i aria-hidden="true">30 s</i> : <svg viewBox="0 0 24 24" aria-hidden="true" data-full={full}>{full ? <path d="M4 13l5.5 5.5L20.5 5.5" /> : <><circle cx="12" cy="12" r="9" /><circle className="ink" cx="12" cy="12" r="4.5" pathLength="100" strokeDasharray={`${share * 100} 100`} /></>}</svg>}<span className="sr">{text}</span></button> : <b>{n}</b>}</td>
      })}</tr>)}</tbody></table>
  </figure>
}
