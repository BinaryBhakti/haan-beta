import { useEffect, useRef, useState } from 'react'
import { CameraTrouble, Stage, useCamera } from './lib/camera.tsx'
import { Figure, thin } from './lib/figure.tsx'
import { count, learn, size, still, type Frame, type Move } from './lib/move.ts'
import { boneNames, type Item } from './lib/plan.ts'
import { useLang, useT } from './lib/ui.tsx'
import { bell, say, wakeSound } from './lib/voice.ts'
import { Count, Title, useCover } from './Parts.tsx'

type Step = 'intro' | 'place' | 'show' | 'learned' | 'unclear'
export type Lesson = { move: Move; figure: number[][] }
/** From the furthest point of one repeat to the next: a loop that starts and ends in the same pose. */
export function lessonFrom(frames: Frame[]): Lesson | null {
  const move = learn(frames), reps = move ? count(frames, move).reps.filter(r => r.counted) : []
  if (!move || reps.length !== 3) return null
  return { move, figure: thin(frames.filter(f => f.t >= reps[0].t && f.t <= reps[1].t), 8, 40) }
}

const READY = 5
/** Show an exercise three times; it comes back as something that can be counted. */
export function Teach({ onAdd, onClose }: { onAdd: (i: Item) => void; onClose: () => void }) {
  const t = useT(), lang = useLang(), [step, setStep] = useState<Step>('intro'), [left, setLeft] = useState(0), [fit, setFit] = useState(false)
  const [lesson, setLesson] = useState<Lesson | null>(null), [name, setName] = useState(''), [target, setTarget] = useState(10)
  const frames = useRef<Frame[]>([]), live = useRef<Step>('intro'), timer = useRef(0), whole = useRef(false)
  const go = (s: Step) => { live.current = s; setStep(s) }
  const finish = () => {
    if (live.current !== 'show') return
    cam.close(); const got = lessonFrom(frames.current); setLesson(got); go(got ? 'learned' : 'unclear')
    say(got ? t('Got it. I counted three.', 'समझ गया। मैंने तीन गिने।') : t('I could not count three. Please show it again.', 'मैं तीन नहीं गिन पाया। कृपया फिर दिखाएँ।'), lang)
  }
  const cam = useCamera(f => {
    if (live.current === 'place') {
      // One side may hide the other, so one of each pair is enough.
      const all = !!f.p && [[11, 12], [23, 24], [25, 26], [27, 28]].every(pair => pair.some(i => f.p![i][3] > 0.5))
      if (all !== whole.current) { whole.current = all; setFit(all) }
    }
    if (live.current !== 'show') return
    frames.current.push(f)
    const all = frames.current, ms = f.t - all[0].t
    // Done when three can be counted and they are still again. People pause between repeats, so stillness alone is not the end.
    if (ms > 60_000 || (ms > 5000 && all.length % 25 === 0 && still(all, 2000) && lessonFrom(all))) finish()
  })
  useEffect(() => () => clearInterval(timer.current), [])
  const begin = async () => {
    clearInterval(timer.current); wakeSound(); go('place'); setLesson(null); frames.current = []; whole.current = false; setFit(false); setLeft(READY)
    if (!await cam.open()) return
    say(t('Step back until I can see your whole body. Get into the starting position.', 'पीछे जाएँ ताकि पूरा शरीर दिखे। शुरू वाली मुद्रा में आ जाएँ।'), lang)
    // The countdown waits for the whole body. After a while it runs anyway: some exercises are done sitting close or lying down.
    let waited = 0, n = READY
    timer.current = window.setInterval(() => {
      if (n === READY && !whole.current && ++waited < 12) return
      setLeft(--n)
      if (n > 0) { bell(); return }
      clearInterval(timer.current); go('show'); bell(true); say(t('Now. Three times, slowly. Then stay still.', 'अब। तीन बार, धीरे-धीरे। फिर रुक जाएँ।'), lang)
    }, 1000)
  }
  const close = () => { clearInterval(timer.current); cam.close(); onClose() }
  const filming = (step === 'place' || step === 'show') && cam.eye !== 'refused' && cam.eye !== 'failed'
  if (filming) return <Filming><div className="bar"><h1>{t('Show me the exercise', 'व्यायाम करके दिखाएँ')}</h1><button className="link" onClick={close}>{t('Close', 'बंद करें')}</button></div>
    <div className="floor"><Stage cam={cam}>{cam.eye === 'on' && step === 'place' && <><Outline fit={fit} />{left < READY && <p className="ready flip" key={left} aria-hidden="true">{left}</p>}</>}
      {step === 'show' && <p className="live"><i aria-hidden="true" />{t('Watching', 'देख रहा हूँ')}</p>}</Stage></div>
    <p className="cue" role="status">{cam.eye !== 'on' ? '' : step === 'show' ? t('Three times, slowly. Then stay still.', 'तीन बार, धीरे-धीरे। फिर रुक जाएँ।') : fit ? t('I can see all of you. Get into the starting position.', 'आप पूरे दिख रहे हैं। शुरू वाली मुद्रा में आएँ।') : t('Step back until your whole body fits.', 'पीछे जाएँ, जब तक पूरा शरीर न दिखे।')}</p>
    <div className="acts">{step === 'show' && <button className="btn primary" onClick={finish}>{t('I’m done', 'हो गया')}</button>}</div></Filming>
  return <section className="stack narrow">
    <div className="row between"><button className="link" onClick={close}>{t('Close', 'बंद करें')}</button></div>
    <CameraTrouble eye={cam.eye} retry={begin} />
    {step === 'intro' && <><Title>{t('Show me the exercise', 'व्यायाम करके दिखाएँ')}</Title><ol className="big-steps">
      <li>{t('Stand the phone or laptop up, 2 to 3 metres away.', 'फ़ोन या लैपटॉप 2 से 3 मीटर दूर खड़ा रखें।')}</li>
      <li>{t('Do the exercise three times, slowly.', 'व्यायाम तीन बार, धीरे-धीरे करें।')}</li>
      <li>{t('Stay still at the end. I will tell you what I understood.', 'आख़िर में रुक जाएँ। मैं बताऊँगा कि क्या समझा।')}</li></ol>
      <button className="btn primary big" onClick={begin}>{t('Open the camera', 'कैमरा खोलें')}</button>
      <p className="small">{t('The video stays in this browser. It is never recorded or sent.', 'वीडियो इसी ब्राउज़र में रहता है। न रिकॉर्ड होता है, न भेजा जाता है।')}</p></>}
    {step === 'unclear' && <><Title>{t('I could not count exactly three', 'मैं ठीक तीन नहीं गिन पाया')}</Title><ul className="plain"><li>{t('Go slower, and pause between repeats.', 'धीरे करें और हर बार के बीच रुकें।')}</li><li>{t('Keep your whole body in view.', 'पूरा शरीर कैमरे में रखें।')}</li><li>{t('Come back to the same position each time.', 'हर बार उसी मुद्रा में लौटें।')}</li></ul>
      <button className="btn primary big" onClick={begin}>{t('Show it again', 'फिर दिखाएँ')}</button></>}
    {step === 'learned' && lesson && <form className="learned stack" onSubmit={e => { e.preventDefault(); onAdd({ name: name.trim(), target, ...lesson }); onClose() }}>
      <Title>{t('Did I get it right?', 'क्या मैं सही समझा?')}</Title>
      <div className="show"><Figure frames={lesson.figure} ms={125} hot={[lesson.move.main]} label={t('A figure repeating the exercise you showed', 'आपके दिखाए व्यायाम को दोहराती आकृति')} /></div>
      <p className="lead">{t('I counted', 'मैंने गिने')} <b>3</b>. {t(`I’m watching the ${boneNames[lesson.move.main][0]}, shown in red.`, `मैं ${boneNames[lesson.move.main][1]} देख रहा हूँ, जो लाल है।`)}</p>
      {size(lesson.move) < 0.7 && <p className="notice">{t('This is a small movement, and I miss small ones more often. Try it once yourself before you send it.', 'यह छोटी हरकत है और छोटी हरकतें मुझसे छूट सकती हैं। भेजने से पहले एक बार ख़ुद करके देखें।')}</p>}
      <label>{t('What do you call it?', 'इसे क्या कहते हैं?')}<input className="field" value={name} onChange={e => setName(e.target.value)} maxLength={60} required placeholder={t('Knee lifts', 'घुटना उठाना')} /></label>
      <div><b>{t('How many times?', 'कितनी बार?')}</b><Count value={target} set={setTarget} /></div>
      <button className="btn primary big">{t('Yes, add it', 'हाँ, जोड़ें')}</button><button type="button" className="btn" onClick={begin}>{t('No, show it again', 'नहीं, फिर दिखाऊँगा')}</button></form>}
  </section>
}
function Filming({ children }: { children: React.ReactNode }) { useCover(); return <section className="session">{children}</section> }
/** Where to stand. Turns green when the whole body can be seen. */
const Outline = ({ fit }: { fit: boolean }) => <svg className="outline" data-fit={fit} viewBox="0 0 100 220" aria-hidden="true"><path d="M50 6a15 15 0 1 1 0 30a15 15 0 1 1 0-30M36 44h28q12 0 14 14l5 54q0 6-5 6t-6-6l-6-42v52l-3 86q0 7-7 7t-6-7l-2-76l-2 76q0 7-6 7t-7-7l-3-86v-52l-6 42q0 6-6 6t-5-6l5-54q2-14 14-14z" /></svg>
