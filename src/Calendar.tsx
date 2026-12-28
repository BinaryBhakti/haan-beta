import type { Session } from './lib/api.ts'
import { today } from './lib/plan.ts'
import { locale, useLang, useT } from './lib/ui.tsx'

export type Day = { done: number; pain: boolean }
export const byDay = (s: Session[]) => s.reduce<Record<string, Day>>((all, x) => {
  if (x.body.chair && x.body.stop !== 'pain') return all // the weekly test is not one of the day's exercises
  const d = (all[x.body.day] ??= { done: 0, pain: false }); if (x.body.stop === 'done' && !x.body.chair) d.done++; if (x.body.stop === 'pain') d.pain = true
  return all
}, {})
/** The wall calendar. A tick when everything was done, how many when some was, a red ring for pain. */
export function Calendar({ days, goal, now = new Date() }: { days: Record<string, Day>; goal: number; now?: Date }) {
  const t = useT(), lang = useLang(), y = now.getFullYear(), m = now.getMonth(), key = today(now)
  const first = new Date(y, m, 1).getDay(), last = new Date(y, m + 1, 0).getDate()
  const week = Array.from({ length: 7 }, (_, i) => new Date(2023, 0, 1 + i)) // 1 January 2023 was a Sunday
  return <figure className="calendar">
    <figcaption>{now.toLocaleDateString(locale(lang), { month: 'long' })} <span>{y}</span></figcaption>
    <table><thead><tr>{week.map((d, i) => <th key={i} scope="col" abbr={d.toLocaleDateString(locale(lang), { weekday: 'long' })}>{d.toLocaleDateString(locale(lang), { weekday: 'short' })}</th>)}</tr></thead>
      <tbody>{Array.from({ length: Math.ceil((first + last) / 7) }, (_, w) => <tr key={w}>{week.map((_, i) => {
        const n = w * 7 + i - first + 1; if (n < 1 || n > last) return <td key={i} />
        const id = today(new Date(y, m, n)), d = days[id], full = !!d && d.done >= goal
        const text = d ? `${full ? t('all done', 'सब किया') : d.done ? t(`${d.done} of ${goal} done`, `${goal} में से ${d.done} किया`) : t('some done', 'कुछ किया')}${d.pain ? t(', stopped for pain', ', दर्द से रुके') : ''}` : ''
        return <td key={i} className={id === key ? 'today' : ''} data-pain={d?.pain}><b>{n}</b>{d && <i data-full={full} title={text}><span aria-hidden="true">{full ? '✓' : d.done ? `${d.done}/${goal}` : t('some', 'कुछ')}</span><span className="sr">{text}</span></i>}</td>
      })}</tr>)}</tbody></table>
  </figure>
}
