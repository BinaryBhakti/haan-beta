import { useEffect, useRef, useState } from 'react'
import type { Result } from './lib/api.ts'
import { CameraTrouble, Stage, useCamera } from './lib/camera.tsx'
import { Figure, thin } from './lib/figure.tsx'
import { chairMove, SECONDS } from './lib/chair.ts'
import { counter, hidden, still, type Frame } from './lib/move.ts'
import { boneNames, today, type Item } from './lib/plan.ts'
import { useLang, useT } from './lib/ui.tsx'
import { bell, say, wakeSound } from './lib/voice.ts'
import { Tally, useCover } from './Parts.tsx'

export type Done = { result: Result; replay: number[][] }
/** One exercise in front of the camera, or from a recording when `play` is given (the demo). `chair`: 30 seconds of standing up, however many. */
export function Session({ item, onDone, onClose, play, chair = false }: { item: Item; chair?: boolean; onDone: (d: Done) => void; onClose: () => void; play?: Frame[] }) {
  const t = useT(), lang = useLang(), [n, setN] = useState(0), [started, setStarted] = useState(false), [cue, setCue] = useState(''), [left, setLeft] = useState(SECONDS), [figure, setFigure] = useState<number[][]>([])
  const move = useRef(item.move), c = useRef(counter(item.move)), all = useRef<Frame[]>([]), on = useRef(false), over = useRef(false), lastMove = useRef(0), nagged = useRef(-Infinity), tries = useRef(0), trace = useRef<Trace>([])
  const tell = (text: string, voice = true) => { setCue(text); if (voice && !play) say(text, lang) }
  const lookAt = (f: Frame) => {
    if (over.current) return
    const all_ = all.current; all_.push(f)
    const away = hidden(f.p, move.current), lost = away.length > (chair && !on.current ? 1 : 0)
    if (!on.current) {
      // The count starts by itself once the person is in view and still, so nobody has to walk back to the phone.
      const calm = !play && !lost && all_.length % 5 === 0 && still(all_, 1500), seat = chair && calm ? chairMove(all_) : null
      if (play || (calm && (!chair || seat))) { if (seat) { move.current = seat; c.current = counter(seat) } on.current = true; setStarted(true); lastMove.current = f.t; all.current = [f]; bell(true); tell(t('Start', 'शुरू करें')) }
      else if (f.t - nagged.current > 7000 && f.t > 2500) {
        nagged.current = f.t
        // Head and feet in view: they are close enough, but one side hides the other.
        const whole = !!f.p && f.p[0][3] > 0.5 && (f.p[27][3] > 0.5 || f.p[28][3] > 0.5), [part, hi] = away.length ? boneNames[away[0]] : ['', '']
        tell(lost ? (f.p ? (whole ? t(`I can’t see your ${part}. Turn a little.`, `${hi} कैमरे में नहीं है। थोड़ा घूमें।`) : t(`I can’t see your ${part}. Move back a little.`, `${hi} कैमरे में नहीं है। थोड़ा पीछे जाएँ।`)) : t('I can’t see you. Stand in front of the phone.', 'आप नहीं दिख रहे। फ़ोन के सामने आएँ।'))
          : chair ? t('Sit on the chair, arms crossed on your chest, and stay still.', 'कुर्सी पर बैठें, हाथ छाती पर बाँधें और रुके रहें।') : t('Get ready and stay still for a moment.', 'तैयार हों और एक पल रुकें।'))
      }
      return
    }
    const before = c.current.n; c.current.push(f)
    const now = c.current.n, last = c.current.reps.at(-1)
    if (play) trace.current.push([f.t, c.current.now, now > before])
    if (chair) { const s = SECONDS - (f.t - all_[0].t) / 1000; setLeft(Math.max(0, Math.ceil(s))); if (s <= 0) { c.current.end(); finish('done'); return } }
    if (now > before) {
      setN(now); lastMove.current = f.t; bell(!chair && now >= item.target)
      if (!chair && now >= item.target) { finish('done'); return }
      tell(String(now))
    } else if (c.current.reps.length > tries.current && last?.why === 'small') { lastMove.current = f.t; tell(t('A little more', 'थोड़ा और')) }
    else if (lost && f.t - nagged.current > 6000) { nagged.current = f.t; tell(t('I can’t see you well. I won’t guess.', 'आप ठीक से नहीं दिख रहे। मैं अंदाज़ा नहीं लगाऊँगा।')) }
    else if (!chair && f.t - lastMove.current > 25_000) { lastMove.current = f.t; tell(t('If you are finished, press Done.', 'अगर हो गया है तो "हो गया" दबाएँ।')) }
    tries.current = c.current.reps.length
  }
  const cam = useCamera(lookAt)
  const finish = (stop: Result['stop']) => {
    if (over.current) return
    over.current = true; cam.close()
    if (stop !== 'done') c.current.end()
    const k = c.current, first = all.current[0]?.t ?? 0
    onDone({
      result: { name: item.name, n: Math.min(k.n, 200), target: item.target, day: today(), stop: !chair && stop === 'early' && k.n >= item.target ? 'done' : stop, heights: k.reps.filter(r => r.counted).slice(0, 60).map(r => +r.height.toFixed(2)), seen: +k.seen.toFixed(2), ...(chair && { chair: true as const }) },
      replay: thin(all.current.filter(f => f.t - first < 45_000), 5, 225),
    })
  }
  useCover()
  const end = useRef(finish); end.current = finish
  useEffect(() => {
    if (!play) { wakeSound(); void cam.open(); return }
    // The recording runs through the same counter as the camera would.
    let i = 0; const t0 = performance.now(), first = play[0].t
    setFigure(thin(play, 8))
    const id = setInterval(() => {
      while (i < play.length && play[i].t - first <= performance.now() - t0) lookRef.current(play[i++])
      if (i >= play.length) { clearInterval(id); end.current('early') }
    }, 30)
    return () => clearInterval(id)
  }, [])
  const lookRef = useRef(lookAt); lookRef.current = lookAt
  const share = chair ? left / SECONDS : n / item.target, blocked = cam.eye === 'refused' || cam.eye === 'failed'
  return <section className="session" aria-label={item.name}>
    <div className="bar"><h1>{item.name}</h1>{play && <span className="chip">{t('Demo', 'डेमो')}</span>}<button className="link" onClick={() => { over.current = true; cam.close(); onClose() }}>{t('Go back', 'वापस जाएँ')}</button></div>
    {blocked ? <div className="floor calm"><CameraTrouble eye={cam.eye} retry={() => void cam.open()} /></div>
      : <div className="floor">{play ? <div className="stage recorded">{figure.length > 0 && <Figure once frames={figure} ms={125} hot={[item.move.main]} label={t('A recorded person doing the exercise, as a figure', 'रिकॉर्ड किया हुआ व्यक्ति, आकृति के रूप में')} />}</div> : <Stage cam={cam} />}
        {(play || cam.eye === 'on') && <Tally n={n} of={chair ? t(`${left} s`, `${left} से`) : `/ ${item.target}`} share={share} quiet={!started} />}
        {play && <Line trace={trace.current} />}
        {!play && !chair && <div className="coach"><Figure frames={item.figure} ms={125} hot={[item.move.main]} label={t('How the exercise goes', 'व्यायाम ऐसे करें')} /></div>}</div>}
    <p className="cue" role="status">{/^\d+$/.test(cue) ? <span className="sr">{cue}</span> : cue}</p>
    <div className="acts"><button className="btn pain" onClick={() => finish('pain')}>{t('Stop, it hurts', 'रुकें, दर्द है')}</button><button className="btn primary" onClick={() => finish('early')}>{t('Done', 'हो गया')}</button></div>
  </section>
}
type Trace = [t: number, share: number, counted: boolean][]
/** The demo shows what the counter sees: how far along the taught movement the person is, and a dot for each one counted. */
function Line({ trace }: { trace: Trace }) {
  const t = useT(), svg = useRef<SVGSVGElement>(null), SPAN = 9000, y = (v: number) => 74 - 56 * Math.max(-0.15, Math.min(1.25, v))
  useEffect(() => {
    let id = 0
    const draw = () => {
      const end = trace.at(-1)?.[0] ?? 0, seen = trace.filter(p => p[0] > end - SPAN), x = (at: number) => 240 - ((end - at) / SPAN) * 236
      svg.current?.querySelector('polyline')!.setAttribute('points', seen.map(p => `${x(p[0]).toFixed(1)},${y(p[1]).toFixed(1)}`).join(' '))
      svg.current?.querySelector('path')!.setAttribute('d', seen.filter(p => p[2]).map(p => `M${x(p[0]).toFixed(1)} ${y(p[1]).toFixed(1)}h.01`).join(''))
      id = requestAnimationFrame(draw)
    }
    draw(); return () => cancelAnimationFrame(id)
  }, [trace])
  return <figure className="line"><svg ref={svg} viewBox="0 0 244 88" aria-hidden="true"><line x1="0" x2="244" y1={y(1)} y2={y(1)} /><line x1="0" x2="244" y1={y(0)} y2={y(0)} /><polyline /><path /></svg><figcaption>{t('What the counter sees: from the start position to as far as was shown. A dot is one counted.', 'काउंटर यह देखता है: शुरू की मुद्रा से जितना दिखाया गया वहाँ तक। हर बिंदु एक गिनती है।')}</figcaption></figure>
}
