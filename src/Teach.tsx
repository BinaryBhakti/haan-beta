import { useEffect, useRef, useState } from 'react'
import { CameraTrouble, Stage, useCamera } from './lib/camera.tsx'
import { Figure, thin } from './lib/figure.tsx'
import { count, learn, size, still, type Frame, type Move } from './lib/move.ts'
import { boneNames, type Item } from './lib/plan.ts'
import { useLang, useT } from './lib/ui.tsx'
import { bell, say, wakeSound } from './lib/voice.ts'

type Step = 'intro' | 'place' | 'show' | 'learned' | 'unclear'
export type Lesson = { move: Move; figure: number[][] }
/** From the furthest point of one repeat to the next: a loop that starts and ends in the same pose. */
export function lessonFrom(frames: Frame[]): Lesson | null {
  const move = learn(frames), reps = move ? count(frames, move).reps.filter(r => r.counted) : []
  if (!move || reps.length !== 3) return null
  return { move, figure: thin(frames.filter(f => f.t >= reps[0].t && f.t <= reps[1].t), 8, 40) }
}

/** Show an exercise three times; it comes back as something that can be counted. */
export function Teach({ onAdd, onClose }: { onAdd: (i: Item) => void; onClose: () => void }) {
  const t = useT(), lang = useLang(), [step, setStep] = useState<Step>('intro'), [left, setLeft] = useState(0)
  const [lesson, setLesson] = useState<Lesson | null>(null), [name, setName] = useState(''), [target, setTarget] = useState(10)
  const frames = useRef<Frame[]>([]), live = useRef<Step>('intro'), timers = useRef<number[]>([])
  const go = (s: Step) => { live.current = s; setStep(s) }
  const finish = () => {
    if (live.current !== 'show') return
    cam.close(); const got = lessonFrom(frames.current); setLesson(got); go(got ? 'learned' : 'unclear')
    say(got ? t('Got it. I counted three.', 'समझ गया। मैंने तीन गिने।') : t('I could not count three. Please show it again.', 'मैं तीन नहीं गिन पाया। कृपया फिर दिखाएँ।'), lang)
  }
  const cam = useCamera(f => {
    if (live.current !== 'show') return
    frames.current.push(f)
    const all = frames.current, ms = f.t - all[0].t
    // Done when three can be counted and they are still again. People pause between repeats, so stillness alone is not the end.
    if (ms > 60_000 || (ms > 5000 && all.length % 25 === 0 && still(all, 2000) && lessonFrom(all))) finish()
  })
  useEffect(() => () => timers.current.forEach(clearTimeout), [])
  const begin = async () => {
    wakeSound(); go('place'); setLesson(null); frames.current = []
    if (!await cam.open()) return
    say(t('Step back until I can see your whole body. Get into the starting position.', 'पीछे जाएँ ताकि पूरा शरीर दिखे। शुरू वाली मुद्रा में आ जाएँ।'), lang)
    timers.current = Array.from({ length: 9 }, (_, i) => window.setTimeout(() => {
      setLeft(8 - i)
      if (i < 8) return
      go('show'); bell(true); say(t('Now. Three times, slowly. Then stay still.', 'अब। तीन बार, धीरे-धीरे। फिर रुक जाएँ।'), lang)
    }, i * 1000))
  }
  const close = () => { timers.current.forEach(clearTimeout); cam.close(); onClose() }
  return <section className="sheet" aria-labelledby="teach">
    <div className="row between"><h2 id="teach">{t('Show me the exercise', 'व्यायाम करके दिखाएँ')}</h2><button className="link" onClick={close}>{t('Close', 'बंद करें')}</button></div>
    <CameraTrouble eye={cam.eye} retry={begin} />
    {step === 'intro' && <><ol className="steps">
      <li>{t('Stand the phone or laptop up, 2 to 3 metres away. Your whole body should fit.', 'फ़ोन या लैपटॉप 2 से 3 मीटर दूर खड़ा रखें। पूरा शरीर दिखना चाहिए।')}</li>
      <li>{t('Do the exercise three times, slowly.', 'व्यायाम तीन बार, धीरे-धीरे करें।')}</li>
      <li>{t('Stay still at the end. I will tell you what I understood.', 'आख़िर में रुक जाएँ। मैं बताऊँगा कि क्या समझा।')}</li></ol>
      <button className="btn primary big" onClick={begin}>{t('Open the camera', 'कैमरा खोलें')}</button>
      <p className="small">{t('The video stays in this browser. It is never recorded or sent.', 'वीडियो इसी ब्राउज़र में रहता है। न रिकॉर्ड होता है, न भेजा जाता है।')}</p></>}
    {(step === 'place' || step === 'show') && cam.eye !== 'refused' && cam.eye !== 'failed' && <Stage cam={cam}>
      {cam.eye === 'on' && <p className="cue" role="status">{step === 'place' ? <>{t('Get into the starting position', 'शुरू वाली मुद्रा में आएँ')} <b>{left}</b></> : t('Three times, slowly. Then stay still.', 'तीन बार, धीरे-धीरे। फिर रुक जाएँ।')}</p>}
      {step === 'show' && <button className="btn over" onClick={finish}>{t('I’m done', 'हो गया')}</button>}</Stage>}
    {step === 'unclear' && <div className="notice"><p>{t('I could not count exactly three. Try again: slower, with your whole body in view, and return to the same position each time.', 'मैं ठीक तीन नहीं गिन पाया। फिर कोशिश करें: धीरे करें, पूरा शरीर दिखे, और हर बार उसी मुद्रा में लौटें।')}</p>
      <button className="btn primary" onClick={begin}>{t('Show it again', 'फिर दिखाएँ')}</button></div>}
    {step === 'learned' && lesson && <form className="learned" onSubmit={e => { e.preventDefault(); onAdd({ name: name.trim(), target, ...lesson }); onClose() }}>
      <Figure frames={lesson.figure} ms={125} hot={[lesson.move.main]} label={t('A stick figure repeating the exercise you showed', 'आपके दिखाए व्यायाम को दोहराती आकृति')} />
      <div className="stack"><p className="lead">{t('I counted', 'मैंने गिने')} <b>3</b>. {t(`I’m watching the ${boneNames[lesson.move.main][0]}, shown in red.`, `मैं ${boneNames[lesson.move.main][1]} देख रहा हूँ, जो लाल है।`)}</p>
        {size(lesson.move) < 0.7 && <p className="notice">{t('This is a small movement, and I miss small ones more often. Try it once yourself before you send it.', 'यह छोटी हरकत है और छोटी हरकतें मुझसे छूट सकती हैं। भेजने से पहले एक बार ख़ुद करके देखें।')}</p>}
        <label>{t('What do you call it?', 'इसे क्या कहते हैं?')}<input className="field" value={name} onChange={e => setName(e.target.value)} maxLength={60} required autoFocus /></label>
        <Count value={target} set={setTarget} />
        <div className="row"><button className="btn primary">{t('Yes, add it', 'हाँ, जोड़ें')}</button><button type="button" className="btn" onClick={begin}>{t('No, show it again', 'नहीं, फिर दिखाऊँगा')}</button></div></div></form>}
  </section>
}
export function Count({ value, set, label }: { value: number; set: (n: number) => void; label?: string }) {
  const t = useT()
  return <label>{label ?? t('How many times?', 'कितनी बार?')}<input className="field short" type="number" inputMode="numeric" min={1} max={50} required value={value || ''} onChange={e => set(Math.min(50, Math.max(0, Math.round(+e.target.value))))} /></label>
}
