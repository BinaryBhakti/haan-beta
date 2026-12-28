import { useEffect, useRef, useState } from 'react'
import { newToken, type Plan as PlanType } from '../lib/api.ts'
import { Figure } from '../lib/figure.tsx'
import { read, write } from '../lib/keep.ts'
import type { Item } from '../lib/plan.ts'
import { api, Problem, useErrorText, useT } from '../lib/ui.tsx'
import { recordVoice } from '../lib/voice.ts'
import { Count, Steps, Title } from '../Parts.tsx'
import { Teach } from '../Teach.tsx'
import starters from '../starters.json'

const empty: PlanType = { name: '', from: '', note: '', times: 1, items: [] }, DRAFT = 'hb:draft'
/** Make a plan, or change one when the family's link is given. A new plan is kept on this device until it is saved. */
export function Plan({ token }: { token?: string }) {
  const t = useT(), errorText = useErrorText(), [plan, setPlan] = useState<PlanType | null>(() => (token ? null : { ...empty, ...read(DRAFT, empty) })), [step, setStep] = useState(0)
  const [teaching, setTeaching] = useState(false), [error, setError] = useState(''), [busy, setBusy] = useState(false), [failed, setFailed] = useState<unknown>()
  const load = () => { setFailed(undefined); if (token) api.getFamily(token).then(f => setPlan(f.plan), setFailed) }
  useEffect(load, [token])
  useEffect(() => { if (!token && plan && (plan.items.length || plan.name)) write(DRAFT, plan) }, [plan, token])
  if (failed) return <Problem text={errorText(failed)} retry={load} />
  if (!plan) return <p role="status">{t('Opening…', 'खुल रहा है…')}</p>
  const set = (p: Partial<PlanType>) => setPlan({ ...plan, ...p })
  const add = (i: Item) => setPlan(p => ({ ...p!, items: [...p!.items, i] }))
  const go = (n: number) => { setStep(n); setError(''); scrollTo(0, 0) }
  const next = async (e: React.FormEvent) => {
    e.preventDefault()
    if (step === 0 && !plan.items.length) { setError(t('Add at least one exercise first.', 'पहले कम से कम एक व्यायाम जोड़ें।')); return }
    if (step < 2) { go(step + 1); return }
    setBusy(true); setError('')
    const id = token ?? newToken(), body = { ...plan, name: plan.name.trim(), from: plan.from.trim(), note: plan.note.trim() }
    try { await (token ? api.updatePlan(id, body) : api.createPlan(id, body)); if (!token) write(DRAFT, undefined); location.hash = `#/f/${id}` } catch (x) { setError(errorText(x)); setBusy(false) }
  }
  if (teaching) return <Teach onAdd={add} onClose={() => setTeaching(false)} />
  const names = starters as (Item & { hi: string })[], left = names.filter(s => !plan.items.some(i => i.move.ms === s.move.ms)), who = plan.name.trim() || t('them', 'उन्हें')
  return <form className="stack wide" onSubmit={next}>
    <Steps now={step} names={[t('Exercises', 'व्यायाम'), t('Who for', 'किसके लिए'), t('Check', 'जाँचें')]} />
    {step === 0 && <><Title key="0">{token ? t('Change the exercises', 'व्यायाम बदलें') : t('Which exercises?', 'कौन से व्यायाम?')}</Title>
      {plan.items.length > 0 && <ul className="items">{plan.items.map((x, i) => <li key={i}><Figure frames={x.figure} ms={125} hot={[x.move.main]} label={x.name} /><div className="stack"><h2>{x.name}</h2>
        <Count value={x.target} set={n => set({ items: plan.items.map((q, j) => (j === i ? { ...q, target: n } : q)) })} />
        <button type="button" className="link" onClick={() => set({ items: plan.items.filter((_, j) => j !== i) })}>{t('Remove', 'हटाएँ')}<span className="sr"> {x.name}</span></button></div></li>)}</ul>}
      {plan.items.length < 8 && <><button type="button" className="teach" onClick={() => setTeaching(true)}><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M6 14h8l4-6h12l4 6h8v26H6z" /><circle cx="24" cy="26" r="8" /></svg><span><b>{plan.items.length ? t('Show another to the camera', 'कैमरे को एक और दिखाएँ') : t('Show an exercise to the camera', 'कैमरे को व्यायाम दिखाएँ')}</b>{t('Any movement. Three times is enough.', 'कोई भी हरकत। तीन बार काफ़ी है।')}</span></button>
        {left.length > 0 && <><h2>{t('Or a gentle one to begin with', 'या शुरुआत के लिए हल्का व्यायाम')}</h2><ul className="starters">{left.map(s => <li key={s.name}><button type="button" onClick={() => add({ name: t(s.name, s.hi), target: s.target, move: s.move, figure: s.figure })}><Figure frames={s.figure} ms={125} hot={[s.move.main]} label="" /><span>{t(s.name, s.hi)}</span></button></li>)}</ul></>}</>}
      <p className="small">{t('Use exercises that a doctor or physiotherapist gave. This app counts. It cannot tell whether an exercise is right for someone.', 'वही व्यायाम डालें जो डॉक्टर या फ़िज़ियोथेरेपिस्ट ने बताए हों। यह ऐप गिनता है। यह नहीं बता सकता कि कौन सा व्यायाम किसके लिए सही है।')}</p></>}
    {step === 1 && <><Title key="1">{t('Who is it for?', 'किसके लिए?')}</Title>
      <label>{t('What you call them', 'आप उन्हें क्या कहते हैं')}<input className="field" required maxLength={40} pattern=".*\S.*" value={plan.name} onChange={e => set({ name: e.target.value })} placeholder={t('Papa', 'पापा')} /></label>
      <label>{t('Your name, so they know who sent it', 'आपका नाम, ताकि वे जानें किसने भेजा')}<input className="field" maxLength={40} value={plan.from} onChange={e => set({ from: e.target.value })} /></label>
      <fieldset><legend>{t('How often each day?', 'दिन में कितनी बार?')}</legend><div className="segments">{[1, 2, 3].map(n => <label key={n}><input type="radio" name="times" checked={plan.times === n} onChange={() => set({ times: n })} /><span>{[t('Once', 'एक बार'), t('Twice', 'दो बार'), t('3 times', 'तीन बार')][n - 1]}</span></label>)}</div></fieldset>
      <label>{t('A note for them (optional)', 'उनके लिए संदेश (चाहें तो)')}<textarea className="field" rows={2} maxLength={300} value={plan.note} onChange={e => set({ note: e.target.value })} placeholder={t('Hold the chair, Papa.', 'कुर्सी पकड़ कर करना, पापा।')} /></label>
      <Voice value={plan.voice} set={voice => setPlan(p => ({ ...p!, voice }))} /></>}
    {step === 2 && <><Title key="2">{t(`Ready for ${who}?`, `${who} के लिए तैयार?`)}</Title>
      <div className="sheet"><ul className="ticks">{plan.items.map((x, i) => <li key={i}><Figure frames={x.figure} ms={125} hot={[x.move.main]} label="" /><b>{x.name}</b><span>{t(`${x.target} times`, `${x.target} बार`)}</span></li>)}</ul>
        <p className="lead">{[t('Once a day.', 'दिन में एक बार।'), t('Twice a day.', 'दिन में दो बार।'), t('Three times a day.', 'दिन में तीन बार।')][plan.times - 1]}</p>
        {plan.note.trim() && <blockquote>{plan.note}{plan.from && <cite>{plan.from}</cite>}</blockquote>}{plan.voice && <p className="good">✓ {t('With your voice message', 'आपके आवाज़ वाले संदेश के साथ')}</p>}</div>
      <p>{t('Saving makes two private links: one to send, and one for you to see what was done.', 'सेव करने पर दो निजी लिंक बनेंगे: एक भेजने के लिए, एक आपके देखने के लिए।')}</p></>}
    {error && <p className="notice bad" role="alert">{error}</p>}
    <div className="acts">{step > 0 && <button type="button" className="btn" onClick={() => go(step - 1)}>{t('Back', 'पीछे')}</button>}
      <button className="btn primary big" disabled={busy}>{busy ? t('Saving…', 'सेव हो रहा है…') : step < 2 ? t('Next', 'आगे') : token ? t('Save changes', 'बदलाव सेव करें') : t('Save and get the link', 'सेव करें और लिंक लें')}</button></div>
    {!token && step === 0 && plan.items.length > 0 && <button type="button" className="link" onClick={() => { write(DRAFT, undefined); setPlan(empty) }}>{t('Clear and start over', 'मिटाकर फिर से शुरू करें')}</button>}
  </form>
}
function Voice({ value, set }: { value?: string; set: (v?: string) => void }) {
  const t = useT(), [on, setOn] = useState(false), [bad, setBad] = useState(false), rec = useRef<Awaited<ReturnType<typeof recordVoice>>>(null)
  useEffect(() => () => rec.current?.stop(), [])
  const start = async () => {
    setBad(false)
    try { rec.current = await recordVoice(); setOn(true); set(await rec.current.done) } catch { setBad(true) }
    setOn(false)
  }
  return <div className="voice"><b>{t('Your voice (optional)', 'आपकी आवाज़ (चाहें तो)')}</b><p className="small">{t('Up to 10 seconds. They can hear you before they start.', '10 सेकंड तक। शुरू करने से पहले वे आपको सुन सकते हैं।')}</p>
    <div className="row">{on ? <button type="button" className="btn pain" onClick={() => rec.current?.stop()}><i className="dot" aria-hidden="true" />{t('Stop recording', 'रिकॉर्डिंग रोकें')}</button> : <button type="button" className="btn" onClick={start}>{value ? t('Record again', 'फिर रिकॉर्ड करें') : t('Record a message', 'संदेश रिकॉर्ड करें')}</button>}
      {value && !on && <><Play src={value} label={t('Listen', 'सुनें')} /><button type="button" className="link" onClick={() => set(undefined)}>{t('Remove', 'हटाएँ')}</button></>}</div>
    {bad && <p className="notice bad" role="alert">{t('The microphone is not allowed in this browser.', 'इस ब्राउज़र में माइक की अनुमति नहीं है।')}</p>}</div>
}
/** A play button big enough for anyone. */
export function Play({ src, label }: { src: string; label: string }) {
  const t = useT(), a = useRef<HTMLAudioElement>(null), [on, setOn] = useState(false)
  return <><button type="button" className="btn" onClick={() => { const x = a.current!; if (on) x.pause(); else { x.currentTime = 0; void x.play().catch(() => setOn(false)) } }}><svg className="glyph" viewBox="0 0 24 24" aria-hidden="true"><path d={on ? 'M6 5h4v14H6zM14 5h4v14h-4z' : 'M7 4l13 8-13 8z'} /></svg>{on ? t('Stop', 'रोकें') : label}</button>
    <audio ref={a} src={src} onPlay={() => setOn(true)} onPause={() => setOn(false)} onEnded={() => setOn(false)} /></>
}
