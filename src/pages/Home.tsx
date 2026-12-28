import { useEffect, useState } from 'react'
import { Figure } from '../lib/figure.tsx'
import { forget, mine } from '../lib/keep.ts'
import type { Item } from '../lib/plan.ts'
import { useT } from '../lib/ui.tsx'
import { Leaf, Stamp } from '../Parts.tsx'
import starters from '../starters.json'

export function Home() {
  const t = useT(), squat = (starters as Item[])[0], [n, setN] = useState(3), [own, setOwn] = useState(mine)
  // The page counts along with the figure, once per repeat.
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const id = setInterval(() => setN(x => (x >= 10 ? 1 : x + 1)), squat.figure.length * 125)
    return () => clearInterval(id)
  }, [])
  const results: [string, string][] = [['94%', t('people it was tuned on', 'जिन पर इसे ट्यून किया')], ['88%', t('a second group of people', 'लोगों का दूसरा समूह')], ['83%', t('rehabilitation patients', 'रिहैब के मरीज़')]]
  return <>
    {own.length > 0 && <section className="mine"><h2>{t('On this device', 'इस फ़ोन पर')}</h2><ul>{own.map(m => <li key={m.token}><a href={`#/${m.kind}/${m.token}`}><b>{m.kind === 'f' ? t(`${m.name}: what was done`, `${m.name}: क्या-क्या किया`) : t(`${m.name}’s exercises`, `${m.name} के व्यायाम`)}</b><span aria-hidden="true">›</span></a>
      <button className="link" onClick={() => { forget(m.token); setOwn(mine()) }}>{t('Forget', 'भूल जाएँ')}<span className="sr"> {m.name}</span></button></li>)}</ul></section>}
    <section className="hero"><div className="stack">
      <p className="ask">{t('“Papa, did you do your exercises?”', '“पापा, व्यायाम किया?”')}</p>
      <h1>{t('“Haan beta, kar li.”', '“हाँ बेटा, कर ली।”')}</h1>
      <p className="lead">{t('Show any exercise to the camera three times. Your parent’s phone learns to count it, and you both know what was really done.', 'कैमरे को कोई भी व्यायाम तीन बार दिखाएँ। माता-पिता का फ़ोन उसे गिनना सीख लेता है, और दोनों को पता रहता है कि सच में कितना हुआ।')}</p>
      <div className="row"><a className="btn primary big" href="#/new">{t('Show an exercise', 'व्यायाम दिखाएँ')}</a><a className="btn big" href="#/demo">{t('See the demo', 'डेमो देखें')}</a></div>
      <p className="small">{t('Free. No app, no account. The video never leaves the phone.', 'मुफ़्त। न ऐप, न अकाउंट। वीडियो फ़ोन से बाहर नहीं जाता।')}</p></div>
      <Leaf><Figure frames={squat.figure} ms={125} hot={[squat.move.main]} label={t('A figure doing a small squat', 'हल्की बैठक करती आकृति')} /><p className="tick" aria-hidden="true"><b key={n} className="flip">{n}</b><span>/ 10</span></p>{n === 10 && <Stamp />}</Leaf></section>
    <section className="how"><h2>{t('How it works', 'यह कैसे काम करता है')}</h2><ol>
      <li><h3>{t('You show it', 'आप दिखाएँ')}</h3><p>{t('Any exercise the physiotherapist gave, three times. It works out which part of the body moves, and asks if it got it right.', 'फ़िज़ियोथेरेपिस्ट का बताया कोई भी व्यायाम, तीन बार। यह समझ लेता है कि कौन सा हिस्सा हिल रहा है, और आपसे पूछता है।')}</p></li>
      <li><h3>{t('They do it', 'वे करें')}</h3><p>{t('They open a link and press one button. The phone counts aloud, in Hindi or English.', 'वे लिंक खोलें और एक बटन दबाएँ। फ़ोन हिंदी या अंग्रेज़ी में बोलकर गिनता है।')}</p></li>
      <li><h3>{t('You both know', 'दोनों को पता रहे')}</h3><p>{t('Every day is marked on a calendar. If they stopped because it hurt, you see that too, so you can call.', 'हर दिन कैलेंडर पर दिखता है। दर्द से रुके हों तो वह भी दिखेगा, ताकि आप फ़ोन कर सकें।')}</p></li></ol></section>
    <section className="proof"><h2>{t('How often is the count right?', 'गिनती कितनी बार सही होती है?')}</h2>
      <dl>{results.map(([x, y]) => <div key={y}><dt>{y}</dt><dd>{x}</dd></div>)}</dl>
      <p>{t('Right means within one of the true number. It is weak at small side steps, and can mistake a very similar movement for the right one.', 'सही मतलब असली गिनती से ज़्यादा से ज़्यादा एक का फ़र्क। छोटे बगल के कदमों में यह कमज़ोर है, और मिलती-जुलती हरकत को सही मान सकता है।')}</p>
      <details><summary>{t('How we tested, and what it cannot do', 'हमने कैसे जाँचा, और यह क्या नहीं कर सकता')}</summary><p>{t('We used published recordings of physiotherapy exercises. One person showed each exercise, and other people were counted. No physiotherapist has reviewed this app.', 'हमने फ़िज़ियोथेरेपी की प्रकाशित रिकॉर्डिंग इस्तेमाल कीं। एक व्यक्ति ने व्यायाम दिखाया, दूसरों को गिना गया। किसी फ़िज़ियोथेरेपिस्ट ने इस ऐप की समीक्षा नहीं की है।')}</p>
        <p>{t('It counts. It does not judge whether an exercise is safe or right for someone. Follow your doctor or physiotherapist.', 'यह सिर्फ़ गिनता है। यह नहीं बताता कि व्यायाम सुरक्षित या सही है। डॉक्टर या फ़िज़ियोथेरेपिस्ट की बात मानें।')}</p></details></section>
  </>
}
