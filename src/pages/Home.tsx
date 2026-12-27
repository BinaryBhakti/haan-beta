import { Figure } from '../lib/figure.tsx'
import type { Item } from '../lib/plan.ts'
import { useT } from '../lib/ui.tsx'
import starters from '../starters.json'

export function Home() {
  const t = useT(), items = starters as Item[]
  return <>
    <section className="hero"><div className="stack">
      <p className="ask">{t('“Papa, did you do your exercises?”', '"पापा, व्यायाम किया?"')}</p>
      <h1>{t('“Haan beta, kar li.”', '"हाँ बेटा, कर ली।"')}</h1>
      <p className="lead">{t('Show an exercise to the camera three times. Your parent’s phone learns to count it, and you both know what was really done.', 'कैमरे को व्यायाम तीन बार दिखाएँ। माता-पिता का फ़ोन उसे गिनना सीख लेता है, और दोनों को पता रहता है कि सच में कितना हुआ।')}</p>
      <div className="row"><a className="btn primary big" href="#/new">{t('Show an exercise', 'व्यायाम दिखाएँ')}</a><a className="btn big" href="#/demo">{t('See the demo', 'डेमो देखें')}</a></div>
      <p className="small">{t('Free. No app, no account. The video never leaves the phone.', 'मुफ़्त। न ऐप, न अकाउंट। वीडियो फ़ोन से बाहर नहीं जाता।')}</p></div>
      <div className="leaf"><div className="nail" aria-hidden="true" /><Figure frames={items[0].figure} ms={125} hot={[items[0].move.main]} label={t('A stick figure doing a squat', 'बैठक करती आकृति')} /><p aria-hidden="true"><b>3</b> / 10</p></div></section>
    <section className="how"><h2>{t('How it works', 'यह कैसे काम करता है')}</h2><ol>
      <li><h3>{t('You show it', 'आप दिखाएँ')}</h3><p>{t('Any exercise the physiotherapist gave. Three times. It works out which part of the body is moving and asks if it got it right.', 'फ़िज़ियोथेरेपिस्ट का बताया कोई भी व्यायाम। तीन बार। यह समझ लेता है कि शरीर का कौन सा हिस्सा हिल रहा है और आपसे पूछता है।')}</p></li>
      <li><h3>{t('They do it', 'वे करें')}</h3><p>{t('They open a link, press one button and follow the figure. The phone counts aloud in Hindi or English, or plays your own voice first.', 'वे लिंक खोलें, एक बटन दबाएँ और आकृति देखकर करें। फ़ोन हिंदी या अंग्रेज़ी में बोलकर गिनता है, और पहले आपकी आवाज़ सुनाता है।')}</p></li>
      <li><h3>{t('You both know', 'दोनों को पता रहे')}</h3><p>{t('A calendar with every day marked. If they stopped because it hurt, you will see that too, so you can call.', 'हर दिन के निशान वाला कैलेंडर। दर्द से रुके हों तो वह भी दिखेगा, ताकि आप फ़ोन कर सकें।')}</p></li></ol></section>
    <section className="honest stack"><h2>{t('How well it counts', 'यह कितना सही गिनता है')}</h2>
      <p>{t('We tested it on published recordings of physiotherapy exercises. One person showed each exercise; other people were counted. The count was within one of the truth in 94% of tests for the people we tuned it on, 88% for a second group, and 83% for rehabilitation patients.', 'हमने इसे फ़िज़ियोथेरेपी की प्रकाशित रिकॉर्डिंग पर जाँचा। एक व्यक्ति ने व्यायाम दिखाया, दूसरों को गिना गया। जिन लोगों पर इसे ट्यून किया, उनमें 94% बार गिनती सही या एक से कम-ज़्यादा थी, दूसरे समूह में 88% बार और मरीज़ों में 83% बार।')}</p>
      <p>{t('It is weak at small side steps, and it can mistake a very similar movement for the right one. It counts; it does not judge whether an exercise is safe or right for someone. Follow your doctor or physiotherapist.', 'छोटे बगल के कदम गिनने में यह कमज़ोर है, और बहुत मिलती-जुलती हरकत को सही मान सकता है। यह सिर्फ़ गिनता है; यह नहीं बताता कि व्यायाम सुरक्षित या सही है। डॉक्टर या फ़िज़ियोथेरेपिस्ट की बात मानें।')}</p></section>
  </>
}
