import { useCallback, useEffect, useState } from 'react'
import { parentToken, type Family as Data, type Session } from '../lib/api.ts'
import { byDay, Calendar } from '../Calendar.tsx'
import { Figure } from '../lib/figure.tsx'
import { forget, remember } from '../lib/keep.ts'
import { today } from '../lib/plan.ts'
import { sharePage } from '../lib/share.ts'
import { api, locale, Problem, useErrorText, useLang, useT } from '../lib/ui.tsx'
import { Title } from '../Parts.tsx'

export function Family({ token }: { token: string }) {
  const t = useT(), errorText = useErrorText(), [data, setData] = useState<Data>(), [failed, setFailed] = useState<unknown>(), [link, setLink] = useState(''), [asking, setAsking] = useState(false), [gone, setGone] = useState(false), [error, setError] = useState('')
  const load = useCallback(() => { setFailed(undefined); api.getFamily(token).then(d => { setData(d); remember({ kind: 'f', token, name: d.plan.name }) }, e => { setFailed(e); if (String(e).includes('not_found')) forget(token) }) }, [token])
  useEffect(() => {
    load(); void parentToken(token).then(p => setLink(`${location.origin}/#/p/${p}`))
    const wake = () => { if (!document.hidden) load() }
    document.addEventListener('visibilitychange', wake); return () => document.removeEventListener('visibilitychange', wake)
  }, [load, token])
  if (gone) return <div className="sheet narrow stack"><Title>{t('Deleted', 'मिटा दिया')}</Title><p>{t('The plan, its history and both links are gone.', 'योजना, उसका रिकॉर्ड और दोनों लिंक मिट गए।')}</p><a className="btn" href="#/">{t('Go to the start', 'शुरू पर जाएँ')}</a></div>
  if (failed && !data) return <Problem text={errorText(failed)} retry={load} />
  if (!data) return <p role="status">{t('Opening…', 'खुल रहा है…')}</p>
  return <Report data={data} replay={id => api.getReplay(token, id)} reload={load} first={!data.sessions.length && <Share link={link} name={data.plan.name} first />}>
    {data.sessions.length > 0 && <Share link={link} name={data.plan.name} first={false} />}
    <section className="sheet stack"><h2>{t('Your private page', 'आपका निजी पेज')}</h2><p>{t('This device remembers it: open Haan Beta and it is there. To see it on another device, save this link. Anyone who has it can see the history.', 'यह फ़ोन इसे याद रखता है: हाँ बेटा खोलें, यह वहीं मिलेगा। दूसरे फ़ोन पर देखने के लिए यह लिंक सेव करें। जिसके पास यह लिंक है वह रिकॉर्ड देख सकता है।')}</p>
      <div className="row"><CopyLink link={`${location.origin}/#/f/${token}`}>{t('Copy my link', 'मेरा लिंक कॉपी करें')}</CopyLink><a className="btn" href={`#/e/${token}`}>{t('Change the plan', 'योजना बदलें')}</a>
        {asking ? <><b>{t('Delete the plan and all history? This cannot be undone.', 'योजना और सारा रिकॉर्ड मिटा दें? यह वापस नहीं आएगा।')}</b><button className="btn pain" onClick={() => api.deletePlan(token).then(() => { forget(token); setGone(true) }, e => { setError(errorText(e)); setAsking(false) })}>{t('Yes, delete', 'हाँ, मिटाएँ')}</button><button className="btn" onClick={() => setAsking(false)}>{t('No', 'नहीं')}</button></>
          : <button className="link" onClick={() => setAsking(true)}>{t('Delete everything', 'सब मिटाएँ')}</button>}</div>{error && <p className="bad" role="alert">{error}</p>}</section>
  </Report>
}

function CopyLink({ link, children }: { link: string; children: React.ReactNode }) {
  const t = useT(), [copied, setCopied] = useState(false)
  return <button className="btn" onClick={() => navigator.clipboard.writeText(link).then(() => setCopied(true), () => setCopied(false))}>{copied ? t('Copied ✓', 'कॉपी हो गया ✓') : children}</button>
}
function Share({ link, name, first }: { link: string; name: string; first: boolean }) {
  const t = useT(), text = t(`${name}, open this and press Start. The phone will count your exercises: ${link}`, `${name}, इसे खोलें और "शुरू करें" दबाएँ। गिनती फ़ोन करेगा: ${link}`)
  return <section className="sheet stack">{first ? <Title>{t(`Now send this to ${name}`, `अब यह ${name} को भेजें`)}</Title> : <h2>{t(`${name}’s link`, `${name} का लिंक`)}</h2>}<p>{t('They need no app and no account. Their link opens the exercises, not this page.', 'न ऐप चाहिए, न अकाउंट। उनका लिंक सिर्फ़ व्यायाम खोलता है, यह पेज नहीं।')}</p>
    <div className="row"><a className={`btn ${first ? 'primary big' : ''}`} href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer">{t('Send on WhatsApp', 'WhatsApp पर भेजें')}</a><CopyLink link={link}>{t('Copy the link', 'लिंक कॉपी करें')}</CopyLink></div>
    <a className="link" href={link}>{t('Open it on this phone', 'इसी फ़ोन पर खोलें')}</a></section>
}

/** The answer to the question first, then one day at a time. Also used by the demo with a sample family. */
export function Report({ data, replay, reload, first, children }: { data: Data; replay: (id: string) => Promise<number[][] | null>; reload?: () => void; first?: React.ReactNode; children?: React.ReactNode }) {
  const t = useT(), lang = useLang(), { plan, sessions } = data, goal = plan.items.length * plan.times, days = byDay(sessions), done = days[today()]?.done ?? 0
  const [chosen, setChosen] = useState<string>(), [bad, setBad] = useState(false), day = chosen ?? (days[today()] ? today() : sessions[0]?.body.day ?? today()), list = sessions.filter(s => s.body.day === day)
  const some = sessions.some(s => s.body.day === today() && !s.body.chair), hurt = sessions.find(s => s.body.stop === 'pain' && Date.now() - +new Date(s.at) < 3 * 86_400_000)
  const answer = done >= goal ? t('Haan beta. All of it.', 'हाँ बेटा। सब कर लिया।') : some && !done ? t('Started today.', 'आज शुरू किया।') : some ? t(`${done} of ${goal} done so far.`, `अब तक ${goal} में से ${done} पूरे।`) : t('Not yet today.', 'आज अभी नहीं।')
  const reps = sessions.reduce((n, s) => n + (s.body.day === today() && !s.body.chair ? s.body.n : 0), 0)
  const tests = sessions.filter(s => s.body.chair && s.body.stop === 'done' && s.body.seen >= 0.8).slice(0, 6).reverse(), usual = tests.at(-1)?.body.target
  const named = day === today() ? t('Today', 'आज') : new Date(`${day}T12:00`).toLocaleDateString(locale(lang), { weekday: 'long', day: 'numeric', month: 'long' })
  return <div className="family">
    <div className="stack">{first || <><header><p className="ask">{t(`${plan.name}, did you do your exercises?`, `${plan.name}, व्यायाम किया?`)}</p><Title>{answer}</Title></header>
      {hurt && <div className="notice bad" role="alert"><p><b>{t(`${plan.name} stopped “${hurt.body.name}” because it hurt.`, `${plan.name} ने दर्द की वजह से "${hurt.body.name}" बीच में रोका।`)}</b> <When at={hurt.at} day /></p><p>{t('Call them. Ask their doctor or physiotherapist before they do it again.', 'उन्हें फ़ोन करें। दोबारा करने से पहले डॉक्टर या फ़िज़ियोथेरेपिस्ट से पूछें।')}</p></div>}
      <section className="sheet"><div className="row between"><h2>{named}</h2>{reload && <button className="link" onClick={reload}>{t('Check again', 'फिर देखें')}</button>}</div>
        <ul className="log">{list.map(s => <Entry key={s.id} s={s} replay={replay} />)}</ul>
        {day === today() && done > 0 && <><button className="btn" onClick={() => { setBad(false); sharePage(plan.name, answer, t(`${reps} repeats counted`, `${reps} बार गिना गया`), lang).catch(() => setBad(true)) }}>{t('Share today’s page', 'आज का पन्ना भेजें')}</button>{bad && <p role="alert" className="bad">{t('The picture could not be made.', 'तस्वीर नहीं बन पाई।')}</p>}</>}</section></>}
      {first && <section className="sheet"><h2>{t('What was done', 'क्या-क्या किया')}</h2><p>{t('It will show here after the first exercise.', 'पहला व्यायाम होते ही यहाँ दिखेगा।')}</p>{reload && <button className="link" onClick={reload}>{t('Check again', 'फिर देखें')}</button>}</section>}
      {tests.length > 0 && <section className="sheet"><h2>{t('Stands in 30 seconds', '30 सेकंड में कितनी बार उठे')}</h2><ol className="tests">{tests.map(s => <li key={s.id}><b>{s.body.n}</b><time dateTime={s.at}>{new Date(s.at).toLocaleDateString(locale(lang), { day: 'numeric', month: 'short' })}</time></li>)}</ol>{!!usual && <p className="small">{t(`Usual for their age is ${usual} or more, from a study at AIIMS, New Delhi. One test is not a diagnosis.`, `AIIMS, नई दिल्ली के अध्ययन के अनुसार इस उम्र में ${usual} या ज़्यादा आम है। एक जाँच से बीमारी तय नहीं होती।`)}</p>}</section>}</div>
    <div className="stack"><Calendar days={days} goal={goal} picked={day} pick={setChosen} />{children}</div>
  </div>
}
function When({ at, day }: { at: string; day?: boolean }) {
  const lang = useLang(); return <time dateTime={at}>{new Date(at).toLocaleString(locale(lang), { ...(day && { weekday: 'short', day: 'numeric', month: 'short' }), hour: 'numeric', minute: '2-digit' })}</time>
}
function Entry({ s, replay }: { s: Session; replay: (id: string) => Promise<number[][] | null> }) {
  const t = useT(), b = s.body, [frames, setFrames] = useState<number[][] | null>(), [bad, setBad] = useState(false), h = Array.isArray(b.heights) ? b.heights : []
  const reach = h.length ? Math.round((h.reduce((a, x) => a + Math.min(x, 1.2), 0) / h.length) * 100) : 0
  return <li><p className="score" data-full={b.n >= b.target && (!b.chair || b.stop === 'done')}><b>{b.n}</b>{!b.chair && <> / {b.target}</>}</p><div><h3>{b.name}</h3><p className="small"><When at={s.at} />
    {b.stop === 'pain' && <b className="bad">{t(' · stopped, it hurt', ' · दर्द से रुके')}</b>}{b.chair ? (b.stop === 'done' ? t(' · stands in 30 seconds', ' · 30 सेकंड में इतनी बार उठे') : t(' · stopped before 30 seconds', ' · 30 सेकंड से पहले रुके')) : reach > 0 && t(` · moved ${reach}% as far as you showed`, ` · आपने जितना दिखाया उसका ${reach}% हिले`)}</p>
    {b.chair && b.stop === 'done' && b.target > 0 && b.seen >= 0.8 && b.n < b.target && <p className="small">{t(`Usual for their age is ${b.target} or more. Mention it to their doctor.`, `इस उम्र में ${b.target} या ज़्यादा आम है। डॉक्टर को बताएँ।`)}</p>}
    {b.seen < 0.8 && <p className="small">{t('The camera lost sight of them for part of this, so the real number may be higher.', 'बीच में कैमरे को वे नहीं दिखे, इसलिए असली गिनती ज़्यादा हो सकती है।')}</p>}
    {s.replay && !frames && <button className="link" onClick={() => { setBad(false); replay(s.id).then(f => (f?.length ? setFrames(f) : setBad(true)), () => setBad(true)) }}>{t('Watch the figure', 'आकृति देखें')}</button>}
    {bad && <p className="small" role="alert">{t('The replay could not be opened.', 'आकृति नहीं खुल पाई।')}</p>}
    {frames && <div className="show"><Figure frames={frames} ms={200} label={t(`Replay of ${b.name}`, `${b.name} की आकृति`)} /></div>}</div></li>
}
