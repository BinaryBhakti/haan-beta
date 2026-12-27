import { useCallback, useEffect, useState } from 'react'
import type { Plan, Result } from '../lib/api.ts'
import { Figure } from '../lib/figure.tsx'
import { today } from '../lib/plan.ts'
import { api, Problem, useErrorText, useLang, useT } from '../lib/ui.tsx'
import { say } from '../lib/voice.ts'
import { Session, type Done } from '../Session.tsx'

type Waiting = { id: string; at: string; result: Result; replay: number[][] }
const read = <T,>(k: string, or: T): T => { try { return JSON.parse(localStorage.getItem(k) ?? 'null') ?? or } catch { return or } }
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* a full or blocked store must not stop the exercise */ } }

export function Parent({ token }: { token: string }) {
  const t = useT(), lang = useLang(), errorText = useErrorText(), id = token.slice(0, 16)
  const [plan, setPlan] = useState<Plan>(), [failed, setFailed] = useState<unknown>(), [agreed, setAgreed] = useState(() => read(`hb:ok:${id}`, false))
  const [now, setNow] = useState(-1), [last, setLast] = useState<Result>(), [unsent, setUnsent] = useState(() => read<Waiting[]>(`hb:queue:${id}`, []).length), [asking, setAsking] = useState(false), [cleared, setCleared] = useState('')
  const [mine, setMine] = useState(() => { const d = read(`hb:day:${id}`, { day: '', n: [] as number[] }); return d.day === today() ? d.n : [] })
  const load = useCallback(() => {
    setFailed(undefined)
    // The last plan is kept on this phone, so the exercises work without internet.
    api.getPlan(token).then(p => { setPlan(p); write(`hb:plan:${id}`, p) }, e => { const kept = read<Plan | null>(`hb:plan:${id}`, null); if (kept && !String(e).includes('not_found')) setPlan(kept); else setFailed(e) })
  }, [token, id])
  const send = useCallback(async () => {
    for (const w of read<Waiting[]>(`hb:queue:${id}`, [])) {
      try { await api.saveSession(token, w.id, w.at, w.result, w.replay) }
      // Refused for good (too old, deleted): drop it. No internet: keep it for next time.
      catch (e) { if (!/invalid|not_found/.test(String(e))) break }
      write(`hb:queue:${id}`, read<Waiting[]>(`hb:queue:${id}`, []).filter(x => x.id !== w.id))
    }
    setUnsent(read<Waiting[]>(`hb:queue:${id}`, []).length)
  }, [token, id])
  useEffect(() => { load(); void send(); window.addEventListener('online', send); return () => window.removeEventListener('online', send) }, [load, send])
  if (failed) return <Problem text={errorText(failed)} retry={load} />
  if (!plan) return <p role="status">{t('Opening…', 'खुल रहा है…')}</p>
  const from = plan.from || t('Your family', 'आपका परिवार')
  if (!agreed) return <div className="sheet narrow stack"><h1>{t(`Namaste, ${plan.name}`, `नमस्ते, ${plan.name}`)}</h1><p className="lead">{t(`${from} made this for you. The phone counts your exercises, so you don’t have to.`, `${from} ने यह आपके लिए बनाया है। गिनती फ़ोन करेगा, आपको नहीं करनी।`)}</p>
    <div><h2>{t('What they will see', 'वे क्या देखेंगे')}</h2><ul className="plain"><li>{t('Which day you exercised, and how many you did', 'किस दिन व्यायाम किया और कितनी बार')}</li><li>{t('A stick figure of the movement', 'हरकत की एक आकृति')}</li><li>{t('If you pressed “Stop, it hurts”', 'अगर आपने "रुकें, दर्द है" दबाया')}</li></ul></div>
    <p className="notice good">{t('Never your video. It does not leave this phone.', 'आपका वीडियो कभी नहीं। वह इस फ़ोन से बाहर नहीं जाता।')}</p>
    <p>{t('Keep a chair or wall within reach. Stop if you feel pain, dizzy or breathless.', 'कुर्सी या दीवार पास रखें। दर्द, चक्कर या साँस फूले तो रुक जाएँ।')}</p>
    <button className="btn primary big" onClick={() => { write(`hb:ok:${id}`, true); setAgreed(true) }}>{t('All right', 'ठीक है')}</button></div>
  const finish = ({ result, replay }: Done) => {
    write(`hb:queue:${id}`, [...read<Waiting[]>(`hb:queue:${id}`, []), { id: crypto.randomUUID(), at: new Date().toISOString(), result, replay }])
    const n = plan.items.map((_, i) => (mine[i] ?? 0) + (i === now && result.stop === 'done' ? 1 : 0))
    setMine(n); write(`hb:day:${id}`, { day: today(), n }); setLast(result); setNow(-1); void send(); scrollTo(0, 0)
    say(result.stop === 'pain' ? t('Please rest. If the pain stays, call your doctor.', 'कृपया आराम करें। दर्द बना रहे तो डॉक्टर को फ़ोन करें।') : result.stop === 'done' ? t(`Well done! ${result.n}.`, `शाबाश! ${result.n}।`) : t(`You did ${result.n}.`, `आपने ${result.n} किए।`), lang)
  }
  if (now >= 0) return <Session item={plan.items[now]} onDone={finish} onClose={() => setNow(-1)} />
  const next = plan.items.findIndex((_, i) => (mine[i] ?? 0) < plan.times), all = next < 0
  return <div className="stack wide parent">
    {last?.stop === 'pain' ? <div className="notice bad" role="alert"><p className="lead">{t('Please rest now.', 'अब आराम करें।')}</p><p>{t('If the pain stays or is strong, call your doctor. Your family will see this when they open their page, but it is not an emergency alert. Call them if you need help.', 'दर्द बना रहे या तेज़ हो तो डॉक्टर को फ़ोन करें। परिवार यह अपना पेज खोलने पर देखेगा, पर यह इमरजेंसी अलर्ट नहीं है। मदद चाहिए तो उन्हें फ़ोन करें।')}</p></div>
      : <h1>{last ? (last.stop === 'done' ? t(`Well done! ${last.n}.`, `शाबाश! ${last.n}।`) : t(`${last.n} of ${last.target}. Every bit counts.`, `${last.target} में से ${last.n}। जितना हुआ, अच्छा है।`)) : all ? t('All done for today!', 'आज का सब हो गया!') : t(`Namaste, ${plan.name}`, `नमस्ते, ${plan.name}`)}</h1>}
    {!last && plan.voice?.startsWith('data:audio/') && <audio controls src={plan.voice} aria-label={t(`Message from ${from}`, `${from} का संदेश`)} />}
    {!last && plan.note && <blockquote>{plan.note}{plan.from && <cite>{plan.from}</cite>}</blockquote>}
    {last && all && <p className="lead">{t('All done for today!', 'आज का सब हो गया!')}</p>}
    {!all && last?.stop !== 'pain' && <button className="btn primary huge" onClick={() => setNow(next)}>{last ? t('Next', 'अगला') : t('Start', 'शुरू करें')}: {plan.items[next].name}</button>}
    <ul className="items">{plan.items.map((x, i) => <li key={i}><Figure frames={x.figure} ms={125} hot={[x.move.main]} label={x.name} /><div className="stack"><h2>{x.name}</h2><p className="lead">{t(`${x.target} times`, `${x.target} बार`)}</p>
      {(mine[i] ?? 0) >= plan.times ? <p className="good"><b>✓ {t('Done', 'हो गया')}</b></p> : plan.times > 1 && <p>{t(`${mine[i] ?? 0} of ${plan.times} rounds today`, `आज ${plan.times} में से ${mine[i] ?? 0} बार`)}</p>}
      <button className="btn" onClick={() => setNow(i)}>{t('Do this one', 'यह करें')}</button></div></li>)}</ul>
    {unsent > 0 && <p className="notice" role="status">{t('Saved on this phone. It will be sent when there is internet.', 'इस फ़ोन में सेव है। इंटरनेट आने पर भेज दिया जाएगा।')}</p>}
    <Remind />
    <details><summary>{t('What my family can see', 'मेरा परिवार क्या देख सकता है')}</summary><p>{t('The days, the counts, a stick figure for the last 7 days, and pain stops. Never video.', 'दिन, गिनती, पिछले 7 दिन की आकृति, और दर्द से रुकना। वीडियो कभी नहीं।')}</p>
      {asking ? <div className="row"><b>{t('Delete everything I have shared? This cannot be undone.', 'जो कुछ साझा किया, सब मिटा दें? यह वापस नहीं आएगा।')}</b><button className="btn pain" onClick={() => { write(`hb:queue:${id}`, []); setUnsent(0); api.clearSessions(token).then(() => setCleared(t('Deleted.', 'मिटा दिया।')), e => setCleared(errorText(e))); setAsking(false) }}>{t('Yes, delete', 'हाँ, मिटाएँ')}</button><button className="btn" onClick={() => setAsking(false)}>{t('No', 'नहीं')}</button></div>
        : <button className="btn" onClick={() => setAsking(true)}>{t('Delete what I have shared', 'जो साझा किया उसे मिटाएँ')}</button>}<p role="status">{cleared}</p></details>
  </div>
}
/** A daily entry for the phone's own calendar, so no notifications service is needed. */
function Remind() {
  const t = useT(), [time, setTime] = useState('08:00')
  const save = () => {
    const d = `${today().replaceAll('-', '')}T${time.replace(':', '')}00`, text = t('Time for your exercises', 'व्यायाम का समय')
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Haan Beta//EN', 'BEGIN:VEVENT', `UID:${crypto.randomUUID()}`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, '')}`, `DTSTART:${d}`, 'DURATION:PT15M', 'RRULE:FREQ=DAILY', `SUMMARY:${text}`, `DESCRIPTION:${location.href}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:PT0M', `DESCRIPTION:${text}`, 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n')
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })); a.download = 'haan-beta.ics'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000)
  }
  return <details><summary>{t('Remind me every day', 'मुझे रोज़ याद दिलाएँ')}</summary><div className="row"><label>{t('Time', 'समय')} <input className="field short" type="time" value={time} onChange={e => setTime(e.target.value || '08:00')} /></label><button className="btn" onClick={save}>{t('Add to my calendar', 'मेरे कैलेंडर में जोड़ें')}</button></div></details>
}
