import { useEffect, useRef, useState } from 'react'
import { newToken, type Plan as PlanType } from '../lib/api.ts'
import { Figure } from '../lib/figure.tsx'
import type { Item } from '../lib/plan.ts'
import { api, Problem, useErrorText, useT } from '../lib/ui.tsx'
import { recordVoice } from '../lib/voice.ts'
import { Count, Teach } from '../Teach.tsx'
import starters from '../starters.json'

const empty: PlanType = { name: '', from: '', note: '', times: 1, items: [] }
/** Make a plan, or change one when the family's link is given. */
export function Plan({ token }: { token?: string }) {
  const t = useT(), errorText = useErrorText(), [plan, setPlan] = useState<PlanType | null>(token ? null : empty)
  const [teaching, setTeaching] = useState(false), [error, setError] = useState(''), [busy, setBusy] = useState(false), [failed, setFailed] = useState<unknown>()
  const load = () => { setFailed(undefined); if (token) api.getFamily(token).then(f => setPlan(f.plan), setFailed) }
  useEffect(load, [token])
  if (failed) return <Problem text={errorText(failed)} retry={load} />
  if (!plan) return <p role="status">{t('Opening…', 'खुल रहा है…')}</p>
  const set = (p: Partial<PlanType>) => setPlan({ ...plan, ...p })
  const add = (i: Item) => setPlan(p => ({ ...p!, items: [...p!.items, i] }))
  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!plan.items.length) { setError(t('Add at least one exercise first.', 'पहले कम से कम एक व्यायाम जोड़ें।')); return }
    setBusy(true); setError('')
    const id = token ?? newToken(), body = { ...plan, name: plan.name.trim(), from: plan.from.trim(), note: plan.note.trim() }
    try { await (token ? api.updatePlan(id, body) : api.createPlan(id, body)); location.hash = `#/f/${id}` } catch (x) { setError(errorText(x)); setBusy(false) }
  }
  if (teaching) return <Teach onAdd={add} onClose={() => setTeaching(false)} />
  const names = starters as (Item & { hi: string })[]
  return <form className="stack wide" onSubmit={save}>
    <h1>{token ? t('Change the plan', 'योजना बदलें') : t('Make a plan', 'योजना बनाएँ')}</h1>
    <p className="notice">{t('Use exercises that a doctor or physiotherapist gave. This app counts. It cannot tell whether an exercise is right for someone.', 'वही व्यायाम डालें जो डॉक्टर या फ़िज़ियोथेरेपिस्ट ने बताए हों। यह ऐप गिनता है। यह नहीं बता सकता कि कौन सा व्यायाम किसके लिए सही है।')}</p>
    <section className="sheet"><h2>{t('Exercises', 'व्यायाम')}</h2>
      {plan.items.length > 0 && <ul className="items">{plan.items.map((x, i) => <li key={i}><Figure frames={x.figure} ms={125} hot={[x.move.main]} label={x.name} /><div className="stack"><h3>{x.name}</h3>
        <Count value={x.target} set={n => set({ items: plan.items.map((q, j) => (j === i ? { ...q, target: n } : q)) })} />
        <button type="button" className="link" onClick={() => set({ items: plan.items.filter((_, j) => j !== i) })}>{t('Remove', 'हटाएँ')}</button></div></li>)}</ul>}
      {plan.items.length < 8 && <><button type="button" className="btn primary big" onClick={() => setTeaching(true)}>{t('Show an exercise to the camera', 'कैमरे को व्यायाम दिखाएँ')}</button>
        <p>{t('Or start with one of these:', 'या इनमें से चुनें:')}</p>
        <div className="row">{names.filter(s => !plan.items.some(i => i.move.ms === s.move.ms)).map(s => <button type="button" className="btn" key={s.name} onClick={() => add({ name: t(s.name, s.hi), target: s.target, move: s.move, figure: s.figure })}>{t(s.name, s.hi)}</button>)}</div></>}
    </section>
    <section className="sheet"><h2>{t('Who is it for?', 'किसके लिए?')}</h2>
      <label>{t('What you call them', 'आप उन्हें क्या कहते हैं')}<input className="field" required maxLength={40} value={plan.name} onChange={e => set({ name: e.target.value })} placeholder={t('Papa', 'पापा')} /></label>
      <label>{t('Your name, so they know who sent it', 'आपका नाम, ताकि वे जानें किसने भेजा')}<input className="field" maxLength={40} value={plan.from} onChange={e => set({ from: e.target.value })} /></label>
      <fieldset><legend>{t('How often each day?', 'दिन में कितनी बार?')}</legend><div className="row">{[1, 2, 3].map(n => <label key={n} className="pick"><input type="radio" name="times" checked={plan.times === n} onChange={() => set({ times: n })} />{n}</label>)}</div></fieldset>
      <label>{t('A note for them (optional)', 'उनके लिए संदेश (चाहें तो)')}<textarea className="field" rows={2} maxLength={300} value={plan.note} onChange={e => set({ note: e.target.value })} placeholder={t('Hold the chair, Papa.', 'कुर्सी पकड़ कर करना, पापा।')} /></label>
      <Voice value={plan.voice} set={voice => set({ voice })} /></section>
    {error && <p className="notice bad" role="alert">{error}</p>}
    <button className="btn primary big" disabled={busy}>{busy ? t('Saving…', 'सेव हो रहा है…') : token ? t('Save changes', 'बदलाव सेव करें') : t('Save and get the link', 'सेव करें और लिंक लें')}</button>
  </form>
}
function Voice({ value, set }: { value?: string; set: (v?: string) => void }) {
  const t = useT(), [on, setOn] = useState(false), [bad, setBad] = useState(false), rec = useRef<Awaited<ReturnType<typeof recordVoice>>>(null)
  const start = async () => {
    setBad(false)
    try { rec.current = await recordVoice(); setOn(true); set(await rec.current.done) } catch { setBad(true) }
    setOn(false)
  }
  return <div className="stack"><b>{t('Your voice (optional)', 'आपकी आवाज़ (चाहें तो)')}</b><p className="small">{t('Up to 10 seconds. They hear you, not a robot, when they open the link.', '10 सेकंड तक। लिंक खोलने पर उन्हें आपकी आवाज़ सुनाई देगी।')}</p>
    <div className="row">{on ? <button type="button" className="btn" onClick={() => rec.current?.stop()}>{t('Stop recording', 'रिकॉर्डिंग रोकें')}</button> : <button type="button" className="btn" onClick={start}>{value ? t('Record again', 'फिर रिकॉर्ड करें') : t('Record a message', 'संदेश रिकॉर्ड करें')}</button>}
      {value && !on && <><audio controls src={value} /><button type="button" className="link" onClick={() => set(undefined)}>{t('Remove', 'हटाएँ')}</button></>}</div>
    {bad && <p className="notice bad" role="alert">{t('The microphone is not allowed in this browser.', 'इस ब्राउज़र में माइक की अनुमति नहीं है।')}</p>}</div>
}
