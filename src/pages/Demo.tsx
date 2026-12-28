import { useEffect, useMemo, useRef, useState } from 'react'
import type { Family, Plan, Result, Session as Saved } from '../lib/api.ts'
import { Figure, unpack } from '../lib/figure.tsx'
import { boneNames, today, type Item } from '../lib/plan.ts'
import { useLang, useT } from '../lib/ui.tsx'
import { lessonFrom, Teach } from '../Teach.tsx'
import { Session, type Done } from '../Session.tsx'
import { Title } from '../Parts.tsx'
import { Report } from './Family.tsx'
import demo from '../demo.json'

/** Everything here stays in this tab. The people are recordings; the learning and the counting are real and happen now. */
export function Demo() {
  const t = useT(), lang = useLang(), [pick, setPick] = useState(0), [step, setStep] = useState<'show' | 'do' | 'family' | 'teach' | 'try'>('show'), [done, setDone] = useState<Done>(), [own, setOwn] = useState<Item>(), [learned, setLearned] = useState(false)
  const d = demo[pick], name = lang === 'hi' ? d.hi : d.name, lesson = useMemo(() => unpack(d.lesson), [d]), other = useMemo(() => unpack(d.other), [d])
  const got = useMemo(() => lessonFrom(lesson), [lesson]), shown = useMemo(() => d.lesson.filter((_, i) => i % 2 === 0).map(r => r.slice(1)), [d]), timer = useRef(0)
  const long = lesson.at(-1)!.t
  useEffect(() => { setLearned(false); if (step !== 'show') return; timer.current = window.setTimeout(() => setLearned(true), long); return () => clearTimeout(timer.current) }, [pick, step, long])
  const item: Item | null = got && { name, target: d.target, ...got }
  const reset = () => { setDone(undefined); setOwn(undefined); setStep('show'); setPick(0) }
  const finish = (x: Done) => { setDone(x); setStep('family'); scrollTo(0, 0) }
  const family = useMemo((): Family => {
    const items = [own ?? item!], plan: Plan = { name: t('Papa', 'पापा'), from: t('Ananya', 'अनन्या'), note: '', times: 2, items }, sessions: Saved[] = []
    const add = (ago: number, hour: number, n: number, stop: Result['stop'], target: number) => { const at = new Date(); at.setDate(at.getDate() - ago); at.setHours(hour, 10)
      sessions.push({ id: `${ago}-${hour}`, at: at.toISOString(), body: { name, n, target, day: today(at), stop, heights: Array(n).fill(0.82), seen: 1 }, replay: false }) }
    const tests = [[1, 11], [8, 10], [15, 8]]
    for (const [ago, a, b] of [[1, 7, 7], [2, 7, 3], [3, 7, 0], [5, 7, 7], [6, 7, 7], [8, 4, 0], [9, 7, 7]]) { add(ago, 8, a, a >= 7 ? 'done' : 'early', 7); if (b) add(ago, 18, b, b >= 7 ? 'done' : 'early', 7) }
    for (const [ago, n] of tests) { const at = new Date(); at.setDate(at.getDate() - ago); at.setHours(19, 0); sessions.push({ id: `chair${ago}`, at: at.toISOString(), body: { name: t('30-second chair test', '30 सेकंड कुर्सी जाँच'), n, target: 9, day: today(at), stop: 'done', heights: [], seen: 1, chair: true }, replay: false }) }
    sessions.sort((a, b) => b.at.localeCompare(a.at))
    if (done) sessions.unshift({ id: 'now', at: new Date().toISOString(), body: done.result, replay: true })
    return { plan, sessions }
  }, [done, own, name, t])
  const label = <p className="sample">{t('Demo. A made-up family and recorded people. Nothing is saved.', 'डेमो। काल्पनिक परिवार और रिकॉर्ड किए लोग। कुछ सेव नहीं होता।')} <button className="link" onClick={reset}>{t('Start over', 'शुरू से')}</button></p>
  if (step === 'teach') return <>{label}<Teach onAdd={i => setOwn(i)} onClose={() => setStep('show')} /></>
  if (step === 'try' && own) return <>{label}<Session item={own} onDone={finish} onClose={() => setStep('show')} /></>
  if (step === 'do' && item) return <>{label}<Session item={item} play={other} onDone={finish} onClose={() => setStep('show')} /></>
  if (step === 'family') return <>{label}<p className="lead">{t('This is what the family sees. The first line is the exercise you just watched.', 'परिवार को यह दिखता है। पहली लाइन वही व्यायाम है जो आपने अभी देखा।')}</p><Report data={family} replay={async () => done?.replay ?? null}><div className="sheet stack"><h2>{t('Now teach it something yourself', 'अब ख़ुद कुछ सिखाएँ')}</h2><p>{t('Any movement you repeat: a knee lift, a shoulder press, a silly dance step.', 'कोई भी हरकत जो दोहराई जाए: घुटना उठाना, हाथ ऊपर करना, डांस का स्टेप।')}</p><button className="btn primary" onClick={() => setStep('teach')}>{t('Use my camera', 'मेरा कैमरा चलाएँ')}</button><a className="btn" href="#/new">{t('Make a real plan', 'असली योजना बनाएँ')}</a></div></Report></>
  return <>{label}
    {own ? <section className="sheet stack"><Title>{t(`It learned “${own.name}”`, `"${own.name}" सीख लिया`)}</Title><p className="lead">{t('Now do it as your parent would, and it will count.', 'अब माता-पिता की तरह करें, गिनती यह करेगा।')}</p><button className="btn primary big" onClick={() => setStep('try')}>{t('Count me', 'मुझे गिनें')}</button></section> : null}
    <section className="stack"><Title>{t('Someone shows an exercise three times', 'कोई तीन बार व्यायाम दिखाता है')}</Title>
      <div className="segments" role="group" aria-label={t('Exercise', 'व्यायाम')}>{demo.map((x, i) => <button key={x.name} aria-pressed={i === pick} onClick={() => setPick(i)}>{lang === 'hi' ? x.hi : x.name}</button>)}</div>
      <div className="lesson sheet"><div className="show"><Figure key={pick} once frames={shown} ms={long / Math.max(1, shown.length - 1)} hot={learned && got ? [got.move.main] : []} label={t('A recorded person showing the exercise three times', 'रिकॉर्ड किया व्यक्ति तीन बार व्यायाम दिखाता हुआ')} /></div>
        <div className="stack">{learned && got ? <><p className="lead" role="status">{t('I counted', 'मैंने गिने')} <b>3</b>. {t(`I’m watching the ${boneNames[got.move.main][0]}, shown in red.`, `मैं ${boneNames[got.move.main][1]} देख रहा हूँ, जो लाल है।`)}</p>
          <p>{t('Nobody told it what this exercise is. Now a different person will do it, on their own phone.', 'इसे किसी ने नहीं बताया कि यह कौन सा व्यायाम है। अब दूसरा व्यक्ति अपने फ़ोन पर करेगा।')}</p><button className="btn primary big" onClick={() => setStep('do')}>{t('Watch it count someone else', 'देखें, दूसरे को गिनता है')}</button></>
          : <><p className="lead" role="status">{t('Watching…', 'देख रहा हूँ…')}</p><button className="link" onClick={() => setLearned(true)}>{t('Skip', 'आगे बढ़ें')}</button></>}</div></div></section>
    <p className="small">{t('Recordings: Clemente et al. 2023, CC BY 4.0. Body points only.', 'रिकॉर्डिंग: Clemente et al. 2023, CC BY 4.0। सिर्फ़ शरीर के बिंदु।')} <a href="https://zenodo.org/records/10408307">Zenodo</a></p></>
}
