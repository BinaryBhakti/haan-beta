import { useCallback, useEffect, useRef, useState } from 'react'
import type { Frame } from './move.ts'
import type { Dot } from './pose.ts'
import { useT } from './ui.tsx'

export type Eye = 'off' | 'loading' | 'on' | 'refused' | 'failed'
const JOIN = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28], [27, 31], [28, 32]]

/** Turns the camera into body points about 25 times a second. The picture is only drawn on this screen. */
export function useCamera(onFrame: (f: Frame) => void) {
  const [eye, setEye] = useState<Eye>('off'), video = useRef<HTMLVideoElement>(null), canvas = useRef<HTMLCanvasElement>(null)
  const stop = useRef(() => {}), handler = useRef(onFrame); handler.current = onFrame
  const close = useCallback(() => { stop.current(); stop.current = () => {}; setEye('off') }, [])
  const open = useCallback(async () => {
    stop.current(); let alive = true, id = 0, stream: MediaStream | undefined, model: Awaited<ReturnType<typeof import('./pose.ts')['openPose']>> | undefined, lock: WakeLockSentinel | undefined
    stop.current = () => { alive = false; cancelAnimationFrame(id); stream?.getTracks().forEach(t => t.stop()); model?.close(); void lock?.release().catch(() => {}) }
    setEye('loading')
    try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } } }) } catch { if (alive) setEye('refused'); return false }
    if (!alive) { stream.getTracks().forEach(t => t.stop()); return false }
    try {
      const v = video.current!; v.srcObject = stream; await v.play()
      model = await (await import('./pose.ts')).openPose()
      if (!alive) { model.close(); return false }
      lock = await navigator.wakeLock?.request('screen').catch(() => undefined)
      let last = 0, seen = -1; const start = performance.now()
      const loop = () => {
        if (!alive) return
        id = requestAnimationFrame(loop)
        const now = performance.now()
        if (now - last < 38 || v.currentTime === seen || v.readyState < 2) return
        last = now; seen = v.currentTime
        const { body, dots } = model!.read(v, now)
        paint(canvas.current, v, dots); handler.current({ t: now - start, p: body })
      }
      setEye('on'); loop(); return true
    } catch (e) { console.warn('camera', e); stop.current(); setEye('failed'); return false }
  }, [])
  useEffect(() => () => stop.current(), [])
  return { eye, open, close, video, canvas }
}
function paint(c: HTMLCanvasElement | null, v: HTMLVideoElement, dots: Dot[]) {
  if (!c) return
  if (c.width !== v.videoWidth) { c.width = v.videoWidth; c.height = v.videoHeight }
  const g = c.getContext('2d')!; g.clearRect(0, 0, c.width, c.height); g.lineWidth = c.height / 60; g.lineCap = 'round'; g.strokeStyle = '#ffd23f'
  for (const [a, b] of JOIN) if (dots[a]?.[2] > 0.5 && dots[b]?.[2] > 0.5) { g.beginPath(); g.moveTo(dots[a][0] * c.width, dots[a][1] * c.height); g.lineTo(dots[b][0] * c.width, dots[b][1] * c.height); g.stroke() }
}

export function Stage({ cam, children }: { cam: ReturnType<typeof useCamera>; children?: React.ReactNode }) {
  const t = useT(), [share, setShare] = useState(0)
  useEffect(() => { let off = () => {}, gone = false; void import('./pose.ts').then(m => { if (!gone) off = m.onLoading(setShare) }, () => {}); return () => { gone = true; off() } }, [])
  return <div className="stage" data-eye={cam.eye}>
    <video ref={cam.video} muted playsInline aria-label={t('You, as the camera sees you', 'आप, जैसा कैमरा देखता है')} /><canvas ref={cam.canvas} aria-hidden="true" />
    {cam.eye === 'loading' && <p className="veil" role="status">{t('Opening the camera. The first time takes a little longer.', 'कैमरा खुल रहा है। पहली बार थोड़ा समय लगता है।')}{share > 0 && share < 1 && <progress value={share} aria-label={t('Loading', 'लोड हो रहा है')} />}</p>}
    {children}
  </div>
}
export function CameraTrouble({ eye, retry }: { eye: Eye; retry: () => void }) {
  const t = useT()
  if (eye !== 'refused' && eye !== 'failed') return null
  return <div className="notice bad" role="alert"><p>{eye === 'refused'
    ? t('The camera is not allowed, or another app is using it. Allow it in the browser’s site settings, then try again.', 'कैमरे की अनुमति नहीं है, या कोई और ऐप उसे चला रहा है। ब्राउज़र की साइट सेटिंग में अनुमति दें, फिर कोशिश करें।')
    : t('This device could not start the body tracker. Try the latest Chrome or Safari.', 'इस फ़ोन पर शरीर पहचानने वाला हिस्सा शुरू नहीं हुआ। नए Chrome या Safari में कोशिश करें।')}</p>
    <button className="btn" onClick={retry}>{t('Try again', 'फिर कोशिश करें')}</button></div>
}
