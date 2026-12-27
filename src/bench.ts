// Development tool: records labelled runs so the counter can be checked against a person's own count.
import { calibrate, count, type Frame, type Point } from './lib/count.ts'
import { openPose } from './lib/pose.ts'

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const video = $<HTMLVideoElement>('v'), canvas = $<HTMLCanvasElement>('c'), say = $('say'), go = $<HTMLButtonElement>('go'), ask = $<HTMLFormElement>('ask')
const show = (s: string) => { say.textContent = s }
const speak = (s: string) => { show(s); speechSynthesis.cancel(); speechSynthesis.speak(new SpeechSynthesisUtterance(s)) }
const wait = (ms: number) => new Promise(r => setTimeout(r, ms))
const BONES = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]]
let frames: Frame[] | null = null, zero = 0, runs = 0

function draw(p: Point[] | null) {
  canvas.width = video.videoWidth; canvas.height = video.videoHeight
  if (!p) return
  const g = canvas.getContext('2d')!, h = canvas.height
  g.lineWidth = h / 80; g.lineCap = 'round'; g.strokeStyle = '#ffd34d'
  for (const [a, b] of BONES) if (p[a][2] > 0.5 && p[b][2] > 0.5) { g.beginPath(); g.moveTo(p[a][0] * h, p[a][1] * h); g.lineTo(p[b][0] * h, p[b][1] * h); g.stroke() }
}

async function start() {
  const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480, facingMode: 'user' } })
  video.srcObject = stream; await video.play()
  const pose = await openPose()
  let last = -1
  const loop = () => {
    if (video.currentTime !== last) {
      last = video.currentTime
      const now = performance.now(), p = pose.read(video, now)
      draw(p); frames?.push({ t: now - zero, p })
    }
    requestAnimationFrame(loop)
  }
  loop(); go.disabled = false; go.textContent = 'Start run'

  $<HTMLFormElement>('f').onsubmit = async e => {
    e.preventDefault(); go.disabled = true; ask.hidden = true
    const setup = Object.fromEntries(new FormData(e.target as HTMLFormElement)) as Record<string, string>
    speak('Go to your chair and sit down'); await wait(8000)
    frames = []; zero = performance.now()
    const type = ['video/webm;codecs=vp9', 'video/webm', 'video/mp4'].find(t => MediaRecorder.isTypeSupported(t))!
    const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 1_000_000 }), parts: Blob[] = []
    rec.ondataavailable = x => parts.push(x.data); rec.start()
    speak('Sit still'); await wait(2500)
    speak('Practice. Stand up fully, then sit down'); await wait(6500)
    const calibration = calibrate(frames)
    if (!calibration) { frames = null; rec.stop(); speak('I could not see a full stand. Move back a little and start again'); go.disabled = false; return }
    speak('Ready. Three'); await wait(1000); speak('Two'); await wait(1000); speak('One'); await wait(1000)
    speak('Go'); const from = performance.now() - zero
    for (let s = 30; s > 0; s--) { if (s < 30) show(String(s)); await wait(from + (31 - s) * 1000 - (performance.now() - zero)) }
    const to = performance.now() - zero
    speak('Stop'); await wait(700); rec.stop(); await new Promise(r => { rec.onstop = r })
    const kept = frames; frames = null
    const got = count(kept, calibration, from, to), fps = kept.filter(f => f.t >= from && f.t <= to).length / ((to - from) / 1000)
    ask.hidden = false; $('n').focus(); show('How many did you count? The app’s number appears after you save.')
    ask.onsubmit = async s => {
      s.preventDefault(); const mine = Number($<HTMLInputElement>('n').value); ask.hidden = true; ask.reset()
      const name = `${new Date().toISOString().slice(0, 19).replace(/[^0-9]/g, '')}-${setup.view}-${setup.light}-${setup.chair}-${setup.style}`
      const round = kept.map(f => ({ t: Math.round(f.t), p: f.p?.map(q => q.map(x => Math.round(x * 1000) / 1000)) ?? null }))
      const saved = await Promise.all([
        fetch(`/save/${name}.json`, { method: 'POST', body: JSON.stringify({ setup, mine, app: got.stands, from, to, fps, calibration, frames: round }) }),
        fetch(`/save/${name}.${type.includes('mp4') ? 'mp4' : 'webm'}`, { method: 'POST', body: new Blob(parts) }),
      ])
      const tr = document.createElement('tr')
      for (const x of [++runs, Object.values(setup).join(', '), mine, got.ok ? got.stands : `could not measure (${got.stands})`, got.attempts.filter(a => a.reason).map(a => a.reason).join(', ') || '-', fps.toFixed(0), `${Math.round(got.seen * 100)}%`]) { const td = document.createElement('td'); td.textContent = String(x); tr.append(td) }
      $('rows').prepend(tr); show(saved.every(r => r.ok) ? 'Saved. Change the setup and start the next run.' : 'Saving failed. Tell Claude.'); go.disabled = false
    }
  }
}
start().catch(e => show(`Could not start: ${e instanceof Error ? e.message : e}`))
