import { useCallback, useEffect, useState } from 'react'
import { parentToken, type Family as Data, type Session } from '../lib/api.ts'
import { byDay, Calendar } from '../Calendar.tsx'
import { Figure } from '../lib/figure.tsx'
import { today } from '../lib/plan.ts'
import { api, locale, Problem, useErrorText, useLang, useT } from '../lib/ui.tsx'

export function Family({ token }: { token: string }) {
  const t = useT(), errorText = useErrorText(), [data, setData] = useState<Data>(), [failed, setFailed] = useState<unknown>(), [link, setLink] = useState(''), [asking, setAsking] = useState(false), [gone, setGone] = useState(false), [error, setError] = useState('')
  const load = useCallback(() => { setFailed(undefined); api.getFamily(token).then(setData, setFailed) }, [token])
  useEffect(() => {
    load(); void parentToken(token).then(p => setLink(`${location.origin}/#/p/${p}`))
    const wake = () => { if (!document.hidden) load() }
    document.addEventListener('visibilitychange', wake); return () => document.removeEventListener('visibilitychange', wake)
  }, [load, token])
  if (gone) return <div className="sheet narrow stack"><h1>{t('Deleted', 'मिटा दिया')}</h1><p>{t('The plan, its history and both links are gone.', 'योजना, उसका रिकॉर्ड और दोनों लिंक मिट गए।')}</p><a className="btn" href="#/">{t('Go to the start', 'शुरू पर जाएँ')}</a></div>
  if (failed && !data) return <Problem text={errorText(failed)} retry={load} />
  if (!data) return <p role="status">{t('Opening…', 'खुल रहा है…')}</p>
  return <Report data={data} replay={id => api.getReplay(token, id)} reload={load}>
    <Share link={link} name={data.plan.name} first={!data.sessions.length} />
    <section className="sheet stack"><h2>{t('Your private page', 'आपका निजी पेज')}</h2><p>{t('Bookmark this page or save its link. Anyone who has it can see this history, and there is no other way to get back.', 'इस पेज को बुकमार्क करें या लिंक सेव करें। जिसके पास यह लिंक है वह रिकॉर्ड देख सकता है, और वापस आने का दूसरा रास्ता नहीं है।')}</p>
      <div className="row"><a className="btn" href={`#/e/${token}`}>{t('Change the plan', 'योजना बदलें')}</a>
        {asking ? <><b>{t('Delete the plan and all history? This cannot be undone.', 'योजना और सारा रिकॉर्ड मिटा दें? यह वापस नहीं आएगा।')}</b><button className="btn pain" onClick={() => api.deletePlan(token).then(() => setGone(true), e => { setError(errorText(e)); setAsking(false) })}>{t('Yes, delete', 'हाँ, मिटाएँ')}</button><button className="btn" onClick={() => setAsking(false)}>{t('No', 'नहीं')}</button></>
          : <button className="link" onClick={() => setAsking(true)}>{t('Delete everything', 'सब मिटाएँ')}</button>}</div>{error && <p className="bad" role="alert">{error}</p>}</section>
  </Report>
}

function Share({ link, name, first }: { link: string; name: string; first: boolean }) {
  const t = useT(), [copied, setCopied] = useState(false)
  const text = t(`${name}, open this and press Start. The phone will count your exercises: ${link}`, `${name}, इसे खोलें और "शुरू करें" दबाएँ। गिनती फ़ोन करेगा: ${link}`)
  return <section className="sheet stack"><h2>{first ? t(`Now send this to ${name}`, `अब यह ${name} को भेजें`) : t(`${name}’s link`, `${name} का लिंक`)}</h2><p>{t('They need no app and no account. Their link opens the exercises, not this page.', 'न ऐप चाहिए, न अकाउंट। उनका लिंक सिर्फ़ व्यायाम खोलता है, यह पेज नहीं।')}</p>
    <div className="row"><a className="btn primary" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer">{t('Send on WhatsApp', 'WhatsApp पर भेजें')}</a>
      <button className="btn" onClick={() => navigator.clipboard.writeText(link).then(() => setCopied(true), () => setCopied(false))}>{copied ? t('Copied', 'कॉपी हो गया') : t('Copy the link', 'लिंक कॉपी करें')}</button><a className="link" href={link}>{t('Open it on this phone', 'इसी फ़ोन पर खोलें')}</a></div></section>
}

/** Today, the month, and what was done. Also used by the demo with a sample family. */
export function Report({ data, replay, reload, children }: { data: Data; replay: (id: string) => Promise<number[][] | null>; reload?: () => void; children?: React.ReactNode }) {
  const t = useT(), { plan, sessions } = data, goal = plan.items.length * plan.times, days = byDay(sessions), now = days[today()], done = now?.done ?? 0
  const all = sessions.filter(s => s.body.day === today() && !s.body.chair), hurt = sessions.find(s => s.body.stop === 'pain' && Date.now() - +new Date(s.at) < 3 * 86_400_000)
  return <div className="family">
    <div className="stack"><p className="ask">{t(`${plan.name}, did you do your exercises?`, `${plan.name}, व्यायाम किया?`)}</p>
      <h1>{done >= goal ? t('Haan beta. All of it.', 'हाँ बेटा। सब कर लिया।') : all.length ? t(`${done} of ${goal} so far today.`, `आज अब तक ${goal} में से ${done}।`) : t('Not yet today.', 'आज अभी नहीं।')}</h1>
      {hurt && <div className="notice bad" role="alert"><p><b>{t(`${plan.name} stopped “${hurt.body.name}” because it hurt.`, `${plan.name} ने दर्द की वजह से "${hurt.body.name}" बीच में रोका।`)}</b> <When at={hurt.at} /></p><p>{t('Call them. Ask their doctor or physiotherapist before they do it again.', 'उन्हें फ़ोन करें। दोबारा करने से पहले डॉक्टर या फ़िज़ियोथेरेपिस्ट से पूछें।')}</p></div>}
      <h2>{t('What was done', 'क्या-क्या किया')}</h2>
      {sessions.length ? <ul className="log">{sessions.slice(0, 12).map(s => <Entry key={s.id} s={s} replay={replay} />)}</ul> : <p>{t('It will show here after the first exercise.', 'पहला व्यायाम होते ही यहाँ दिखेगा।')}</p>}
      {reload && <button className="link" onClick={reload}>{t('Check again', 'फिर देखें')}</button>}</div>
    <div className="stack"><Calendar days={days} goal={goal} />{children}</div>
  </div>
}
function When({ at }: { at: string }) {
  const lang = useLang(); return <time dateTime={at}>{new Date(at).toLocaleString(locale(lang), { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</time>
}
function Entry({ s, replay }: { s: Session; replay: (id: string) => Promise<number[][] | null> }) {
  const t = useT(), b = s.body, [frames, setFrames] = useState<number[][] | null>(), [bad, setBad] = useState(false), h = b.heights ?? []
  const reach = h.length ? Math.round((h.reduce((a, x) => a + Math.min(x, 1.2), 0) / h.length) * 100) : 0
  return <li><div className="row between"><div><b>{b.name}</b><br /><When at={s.at} /></div><p className="score" data-full={b.n >= b.target && (!b.chair || b.stop === 'done')}><b>{b.n}</b>{!b.chair && <> / {b.target}</>}</p></div>
    {b.chair && <p className="small">{b.stop === 'done' ? t('stands in 30 seconds', '30 सेकंड में इतनी बार उठे') : t('stopped before 30 seconds', '30 सेकंड से पहले रुके')}{b.stop === 'done' && b.target > 0 && b.seen >= 0.8 && (b.n >= b.target ? t(`. Usual for their age is ${b.target} or more.`, `। इस उम्र में ${b.target} या ज़्यादा आम है।`) : t(`. Usual for their age is ${b.target} or more. Mention it to their doctor; one test is not a diagnosis.`, `। इस उम्र में ${b.target} या ज़्यादा आम है। डॉक्टर को बताएँ; एक जाँच से बीमारी तय नहीं होती।`))}</p>}
    {!b.chair && h.length > 0 && <p className="small">{t(`Moved ${reach}% as far as you showed`, `आपने जितना दिखाया उसका ${reach}% हिले`)}{b.stop === 'pain' ? t(' · stopped, it hurt', ' · दर्द से रुके') : ''}</p>}
    {b.seen < 0.8 && <p className="small">{t('The camera lost sight of them for part of this, so the real number may be higher.', 'बीच में कैमरे को वे नहीं दिखे, इसलिए असली गिनती ज़्यादा हो सकती है।')}</p>}
    {s.replay && !frames && <button className="link" onClick={() => { setBad(false); replay(s.id).then(f => (f?.length ? setFrames(f) : setBad(true)), () => setBad(true)) }}>{t('Watch the stick figure', 'आकृति देखें')}</button>}
    {bad && <p className="small" role="alert">{t('The replay could not be opened.', 'आकृति नहीं खुल पाई।')}</p>}
    {frames && <Figure frames={frames} ms={200} label={t(`Replay of ${b.name}`, `${b.name} की आकृति`)} />}</li>
}
