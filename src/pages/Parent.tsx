import { useCallback, useEffect, useState } from 'react'
import type { Plan, Result } from '../lib/api.ts'
import { chairItem, usual, type Who } from '../lib/chair.ts'
import { Figure } from '../lib/figure.tsx'
import { forget, read, remember, write } from '../lib/keep.ts'
import { today } from '../lib/plan.ts'
import { api, Problem, useErrorText, useLang, useT } from '../lib/ui.tsx'
import { say } from '../lib/voice.ts'
import { DateLine, Leaf, Stamp, Title } from '../Parts.tsx'
import { Session, type Done } from '../Session.tsx'
import { Play } from './Plan.tsx'

type Waiting = { id: string; at: string; result: Result; replay: number[][] }

export function Parent({ token }: { token: string }) {
  const t = useT(), lang = useLang(), errorText = useErrorText(), id = token.slice(0, 16)
  const [plan, setPlan] = useState<Plan>(), [failed, setFailed] = useState<unknown>(), [agreed, setAgreed] = useState(() => read(`hb:ok:${id}`, false))
  const [now, setNow] = useState(-1), [test, setTest] = useState<'ask' | Who>(), [tested, setTested] = useState(() => read(`hb:chair:${id}`, '')), [last, setLast] = useState<Result>(), [unsent, setUnsent] = useState(() => read<Waiting[]>(`hb:queue:${id}`, []).length), [asking, setAsking] = useState(false), [cleared, setCleared] = useState('')
  const [mine, setMine] = useState(() => { const d = read(`hb:day:${id}`, { day: '', n: [] as number[] }); return d.day === today() ? d.n : [] })
  const load = useCallback(() => {
    setFailed(undefined)
    // The last plan is kept on this phone, so the exercises work without internet.
    api.getPlan(token).then(p => { setPlan(p); write(`hb:plan:${id}`, p); if (read(`hb:ok:${id}`, false)) remember({ kind: 'p', token, name: p.name }) }, e => { const kept = read<Plan | null>(`hb:plan:${id}`, null); if (kept && !String(e).includes('not_found')) setPlan(kept); else { setFailed(e); if (String(e).includes('not_found')) { forget(token); write(`hb:plan:${id}`, undefined) } } })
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
  // The tracker is 9 MB, so it starts downloading while the person is still reading.
  useEffect(() => { if (plan) void import('../lib/pose.ts').then(m => m.warm(), () => {}) }, [!plan])
  if (failed) return <Problem text={errorText(failed)} retry={load} />
  if (!plan) return <p role="status">{t('Opening…', 'खुल रहा है…')}</p>
  const from = plan.from || t('Your family', 'आपका परिवार')
  if (!agreed) return <div className="stack narrow parent"><Title>{t(`Namaste, ${plan.name}`, `नमस्ते, ${plan.name}`)}</Title><p className="lead">{t(`${from} made this for you. The phone counts your exercises, so you don’t have to.`, `${from} ने यह आपके लिए बनाया है। गिनती फ़ोन करेगा, आपको नहीं करनी।`)}</p>
    <div className="sheet"><h2>{t('What they will see', 'वे क्या देखेंगे')}</h2><ul className="plain"><li>{t('Which day you exercised, and how many you did', 'किस दिन व्यायाम किया और कितनी बार')}</li><li>{t('A drawn figure of the movement', 'हरकत की एक आकृति')}</li><li>{t('If you pressed “Stop, it hurts”', 'अगर आपने "रुकें, दर्द है" दबाया')}</li></ul>
    <p className="good"><b>{t('Never your video. It does not leave this phone.', 'आपका वीडियो कभी नहीं। वह इस फ़ोन से बाहर नहीं जाता।')}</b></p></div>
    <p>{t('Keep a chair or wall within reach. Stop if you feel pain, dizzy or breathless.', 'कुर्सी या दीवार पास रखें। दर्द, चक्कर या साँस फूले तो रुक जाएँ।')}</p>
    <button className="btn primary big" onClick={() => { write(`hb:ok:${id}`, true); remember({ kind: 'p', token, name: plan.name }); setAgreed(true); scrollTo(0, 0) }}>{t('All right', 'ठीक है')}</button></div>
  const finish = ({ result, replay }: Done) => {
    write(`hb:queue:${id}`, [...read<Waiting[]>(`hb:queue:${id}`, []), { id: crypto.randomUUID(), at: new Date().toISOString(), result, replay }])
    const n = plan.items.map((_, i) => (mine[i] ?? 0) + (i === now && result.stop === 'done' ? 1 : 0))
    setMine(n); write(`hb:day:${id}`, { day: today(), n }); setLast(result); setNow(-1); setTest(undefined)
    if (result.chair && result.stop === 'done') { setTested(result.day); write(`hb:chair:${id}`, result.day) }
    void send(); scrollTo(0, 0)
    say(result.stop === 'pain' ? t('Please rest. If the pain stays, call your doctor.', 'कृपया आराम करें। दर्द बना रहे तो डॉक्टर को फ़ोन करें।') : result.stop === 'done' ? t(`Well done! ${result.n}.`, `शाबाश! ${result.n}।`) + (result.chair ? t(' Please sit and rest.', ' अब बैठकर आराम करें।') : '') : t(`You did ${result.n}.`, `आपने ${result.n} किए।`), lang)
  }
  if (test === 'ask') return <ChairIntro start={setTest} close={() => setTest(undefined)} />
  if (test) return <Session chair item={chairItem(t('30-second chair test', '30 सेकंड कुर्सी जाँच'), test)} onDone={finish} onClose={() => setTest(undefined)} />
  if (now >= 0) return <Session item={plan.items[now]} onDone={finish} onClose={() => setNow(-1)} />
  const next = plan.items.findIndex((_, i) => (mine[i] ?? 0) < plan.times), all = next < 0, goal = plan.items.length * plan.times, sets = plan.items.reduce((s, _, i) => s + Math.min(plan.times, mine[i] ?? 0), 0)
  const waiting = unsent > 0 && <p className="notice" role="status">{t('Saved on this phone. It will be sent when there is internet.', 'इस फ़ोन में सेव है। इंटरनेट आने पर भेज दिया जाएगा।')}</p>
  const dots = <p className="dots"><span aria-hidden="true">{Array.from({ length: goal }, (_, i) => <i key={i} data-on={i < sets} />)}</span>{t(`${sets} of ${goal} done today`, `आज ${goal} में से ${sets} हुए`)}</p>
  if (last) return <div className="stack narrow parent after">{last.stop === 'pain'
    ? <div className="notice bad" role="alert"><Title>{t('Please rest now.', 'अब आराम करें।')}</Title><p>{t('If the pain stays or is strong, call your doctor. Your family will see this when they open their page, but it is not an emergency alert. Call them if you need help.', 'दर्द बना रहे या तेज़ हो तो डॉक्टर को फ़ोन करें। परिवार यह अपना पेज खोलने पर देखेगा, पर यह इमरजेंसी अलर्ट नहीं है। मदद चाहिए तो उन्हें फ़ोन करें।')}</p></div>
    : <><Leaf className={all && !last.chair ? 'torn' : ''}>{all && !last.chair ? <DateLine /> : <p className="date"><b>{last.n}</b><span>{last.chair ? t('in 30 seconds', '30 सेकंड में') : t(`of ${last.target}`, `${last.target} में से`)}</span></p>}{last.stop === 'done' && <Stamp />}</Leaf>
      {last.chair ? <ChairResult r={last} /> : <Title>{last.stop === 'done' ? t(`Well done! ${last.n}.`, `शाबाश! ${last.n}।`) : t(`${last.n} of ${last.target}. Every bit counts.`, `${last.target} में से ${last.n}। जितना हुआ, अच्छा है।`)}</Title>}
      {all && !last.chair && <p className="lead">{t('All done for today!', 'आज का सब हो गया!')}</p>}{!last.chair && dots}</>}
    {waiting}
    {!all && last.stop !== 'pain' && !last.chair && <button className="btn primary huge" onClick={() => setNow(next)}><small>{t('Next', 'अगला')}</small>{plan.items[next].name}</button>}
    <button className={`btn ${all || last.stop === 'pain' || last.chair ? 'primary big' : 'big'}`} onClick={() => { setLast(undefined); scrollTo(0, 0) }}>{all && !last.chair ? t('Finish', 'ख़त्म') : t('Rest for now', 'अभी आराम')}</button></div>
  return <div className="stack narrow parent">
    <Title>{all ? t('All done for today!', 'आज का सब हो गया!') : t(`Namaste, ${plan.name}`, `नमस्ते, ${plan.name}`)}</Title>
    {!all && plan.note && <blockquote>{plan.note}{plan.from && <cite>{plan.from}</cite>}</blockquote>}
    {!all && plan.voice?.startsWith('data:audio/') && <div><Play src={plan.voice} label={t(`Hear ${from}`, `${from} को सुनें`)} /></div>}
    <Leaf className="day"><DateLine />{all ? <Stamp /> : <Figure frames={plan.items[next].figure} ms={125} hot={[plan.items[next].move.main]} label={plan.items[next].name} />}{dots}</Leaf>
    {!all && <button className="btn primary huge" onClick={() => setNow(next)}><small>{t('Start', 'शुरू करें')}</small>{plan.items[next].name}</button>}
    {waiting}
    <section><h2>{t('Today', 'आज')}</h2><ul className="todo">{plan.items.map((x, i) => { const ok = (mine[i] ?? 0) >= plan.times; return <li key={i}><button onClick={() => setNow(i)}><i data-on={ok} aria-hidden="true">{ok ? '✓' : ''}</i><b>{x.name}</b><span>{ok ? t('Done', 'हो गया') : plan.times > 1 ? t(`${x.target} times · ${mine[i] ?? 0} of ${plan.times}`, `${x.target} बार · ${plan.times} में से ${mine[i] ?? 0}`) : t(`${x.target} times`, `${x.target} बार`)}</span></button></li> })}</ul></section>
    <details className="more"><summary>{t('More', 'और')}</summary>
      <section><h2>{t('Weekly 30-second chair test', 'हफ़्ते की 30 सेकंड कुर्सी जाँच')}</h2><p>{tested && Date.now() - +new Date(tested) < 6.5 * 86_400_000 ? t('Done this week. ✓', 'इस हफ़्ते हो गया। ✓') : t('How many times can you stand up from a chair? It shows how strong your legs are.', 'कुर्सी से कितनी बार उठ सकते हैं? इससे पैरों की ताक़त पता चलती है।')}</p><button className="btn" onClick={() => { setTest('ask'); scrollTo(0, 0) }}>{t('About the test', 'जाँच के बारे में')}</button></section>
      <Remind />
      <section><h2>{t('What my family can see', 'मेरा परिवार क्या देख सकता है')}</h2><p>{t('The days, the counts, a figure for the last 7 days, and pain stops. Never video.', 'दिन, गिनती, पिछले 7 दिन की आकृति, और दर्द से रुकना। वीडियो कभी नहीं।')}</p>
        {asking ? <div className="row"><b>{t('Delete everything I have shared? This cannot be undone.', 'जो कुछ साझा किया, सब मिटा दें? यह वापस नहीं आएगा।')}</b><button className="btn pain" onClick={() => { write(`hb:queue:${id}`, []); setUnsent(0); api.clearSessions(token).then(() => setCleared(t('Deleted.', 'मिटा दिया।')), e => setCleared(errorText(e))); setAsking(false) }}>{t('Yes, delete', 'हाँ, मिटाएँ')}</button><button className="btn" onClick={() => setAsking(false)}>{t('No', 'नहीं')}</button></div>
          : <button className="btn" onClick={() => setAsking(true)}>{t('Delete what I have shared', 'जो साझा किया उसे मिटाएँ')}</button>}<p role="status">{cleared}</p></section></details>
  </div>
}
function ChairIntro({ start, close }: { start: (w: Who) => void; close: () => void }) {
  const t = useT(), [sex, setSex] = useState<Who['sex']>('man'), [age, setAge] = useState<Who['age']>('66')
  return <div className="narrow stack parent"><button className="link" onClick={close}>{t('Go back', 'वापस जाएँ')}</button><Title>{t('30-second chair test', '30 सेकंड कुर्सी जाँच')}</Title>
    <ol className="big-steps"><li>{t('Put a strong chair without wheels against a wall. Have someone near you.', 'बिना पहियों की मज़बूत कुर्सी दीवार से सटाकर रखें। पास में कोई हो।')}</li><li>{t('Sit in the middle, feet flat, arms crossed on your chest. The phone must see all of you.', 'बीच में बैठें, पैर ज़मीन पर, हाथ छाती पर बाँधें। फ़ोन को आप पूरे दिखें।')}</li><li>{t('After the bell, stand up fully and sit down, as many times as is comfortable, until it stops.', 'घंटी के बाद पूरा खड़े हों और बैठें, जितनी बार आराम से हो, रुकने तक।')}</li></ol>
    <p className="notice"><b>{t('Do not do this if you need your hands to stand up, feel unsteady, or your doctor told you not to.', 'अगर उठने के लिए हाथ लगते हैं, संतुलन ठीक नहीं, या डॉक्टर ने मना किया है, तो यह न करें।')}</b></p>
    <div className="row"><label>{t('I am a', 'मैं')} <select className="field short" value={sex} onChange={e => setSex(e.target.value as Who['sex'])}><option value="man">{t('man', 'पुरुष हूँ')}</option><option value="woman">{t('woman', 'महिला हूँ')}</option></select></label>
      <label>{t('Age', 'उम्र')} <select className="field short" value={age} onChange={e => setAge(e.target.value as Who['age'])}><option value="under">{t('under 60', '60 से कम')}</option><option value="60">60–65</option><option value="66">66–70</option><option value="71">{t('over 70', '70 से ज़्यादा')}</option></select></label></div>
    <p className="small">{usual({ sex, age }) ? t('Your number is compared with a study of 723 healthy older people at AIIMS, New Delhi. Your family sees the number and the usual number.', 'आपकी गिनती की तुलना AIIMS, नई दिल्ली के 723 स्वस्थ बुज़ुर्गों के अध्ययन से होगी। परिवार आपकी गिनती और आम गिनती देखेगा।') : t('Below 60 there is only your number, no comparison. Your family sees it.', '60 से कम उम्र में सिर्फ़ गिनती दिखेगी, तुलना नहीं। परिवार इसे देखेगा।')}</p>
    <button className="btn primary big" onClick={() => start({ sex, age })}>{t('Start the test', 'जाँच शुरू करें')}</button></div>
}
function ChairResult({ r }: { r: Result }) {
  const t = useT()
  if (r.stop !== 'done') return <Title>{t('Stopped early. That is fine.', 'पहले रुक गए। कोई बात नहीं।')}</Title>
  return <><Title>{t(`${r.n} times in 30 seconds.`, `30 सेकंड में ${r.n} बार।`)}</Title>
    {r.seen < 0.8 ? <p className="lead">{t('The camera lost sight of you for part of this, so the real number may be higher.', 'बीच में आप कैमरे में नहीं दिखे, इसलिए असली गिनती ज़्यादा हो सकती है।')}</p>
      : r.target > 0 && <p className="lead">{r.n >= r.target ? t(`Usual for your age is ${r.target} or more.`, `आपकी उम्र में ${r.target} या ज़्यादा आम है।`) : t(`Usual for your age is ${r.target} or more. Mention this to your doctor or physiotherapist. One test is not a diagnosis.`, `आपकी उम्र में ${r.target} या ज़्यादा आम है। डॉक्टर या फ़िज़ियोथेरेपिस्ट को बताएँ। एक जाँच से बीमारी तय नहीं होती।`)}</p>}</>
}
/** A daily entry for the phone's own calendar, so no notifications service is needed. */
function Remind() {
  const t = useT(), [time, setTime] = useState('08:00')
  const save = () => {
    const d = `${today().replaceAll('-', '')}T${time.replace(':', '')}00`, text = t('Time for your exercises', 'व्यायाम का समय')
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Haan Beta//EN', 'BEGIN:VEVENT', `UID:${crypto.randomUUID()}`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, '')}`, `DTSTART:${d}`, 'DURATION:PT15M', 'RRULE:FREQ=DAILY', `SUMMARY:${text}`, `DESCRIPTION:${location.href}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:PT0M', `DESCRIPTION:${text}`, 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n')
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })); a.download = 'haan-beta.ics'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000)
  }
  return <section><h2>{t('Remind me every day', 'मुझे रोज़ याद दिलाएँ')}</h2><div className="row"><label>{t('Time', 'समय')} <input className="field short" type="time" value={time} onChange={e => setTime(e.target.value || '08:00')} /></label><button className="btn" onClick={save}>{t('Add to my calendar', 'मेरे कैलेंडर में जोड़ें')}</button></div></section>
}
