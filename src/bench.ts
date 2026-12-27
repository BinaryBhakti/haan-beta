// Development tool: records labelled runs so the counter can be checked against a person's own count.
import { calibrate, count, type Frame, type Point } from './lib/count.ts'
import { openPose } from './lib/pose.ts'

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const video = $<HTMLVideoElement>('v'), canvas = $<HTMLCanvasElement>('c'), say = $('say'), go = $<HTMLButtonElement>('go'), ask = $<HTMLFormElement>('ask')
const show = (s: string) => { say.textContent = s }
const speak = (s: string) => { show(s); speechSynthesis.cancel(); speechSynthesis.speak(new SpeechSynthesisUtterance(s)) }
const wait = (ms: number) => new Promise(r => setTimeout(r, ms))
const BONES = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]]
const big = $('count')
let live: (() => void) | null = null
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
      draw(p); frames?.push({ t: now - zero, p }); live?.()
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
    // The clock starts only when the person is really sitting.
    speak('Good. Sit down on the chair and cross your arms')
    for (const since = performance.now(); ;) {
      await wait(300); const t = performance.now() - zero
      if (count(frames, calibration, t - 1500, t).sitting && performance.now() - since > 2500) break
      if (performance.now() - since > 25_000) { frames = null; rec.stop(); speak('I did not see you sit down. Press start to try again'); go.disabled = false; return }
    }
    speak('Ready. Three'); await wait(1000); speak('Two'); await wait(1000); speak('One'); await wait(1000)
    speak('Go'); const from = performance.now() - zero
    let tick = 0, had = 0, nagged = 0
    big.textContent = '0'
    live = () => {
      if (tick++ % 4) return
      const t = performance.now() - zero, r = count(frames!, calibration, from, t), n = r.stands
      if (n > had) { had = n; big.textContent = String(n); speechSynthesis.cancel(); speechSynthesis.speak(new SpeechSynthesisUtterance(String(n))) }
      if (!n && t - from > 8000 && !nagged++) speak('Stand up fully, then sit back down')
    }
    for (let s = 30; s > 0; s--) { if (s < 30) show(String(s)); await wait(from + (31 - s) * 1000 - (performance.now() - zero)) }
    const to = performance.now() - zero; live = null
    speak('Stop'); await wait(700); rec.stop(); await new Promise(r => { rec.onstop = r })
    const kept = frames; frames = null
    const got = count(kept, calibration, from, to), fps = kept.filter(f => f.t >= from && f.t <= to).length / ((to - from) / 1000)
    ask.hidden = false; $('n').focus(); big.textContent = ''; show(`Time! The app counted ${got.stands}.`)
    ask.onsubmit = async s => {
      s.preventDefault(); const mine = Number($<HTMLInputElement>('n').value); ask.hidden = true; ask.reset()
      const name = `${new Date().toISOString().slice(0, 19).replace(/[^0-9]/g, '')}-${setup.view}-${setup.light}-${setup.chair}-${setup.style}`
      const round = kept.map(f => ({ t: Math.round(f.t), p: f.p?.map(q => q.map(x => Math.round(x * 1000) / 1000)) ?? null }))
      const saved = await Promise.all([
        fetch(`/save/${name}.json`, { method: 'POST', body: JSON.stringify({ setup, mine, app: got.stands, from, to, fps, calibration, frames: round }) }),
        fetch(`/save/${name}.${type.includes('mp4') ? 'mp4' : 'webm'}`, { method: 'POST', body: new Blob(parts) }),
      ])
      const tr = document.createElement('tr')
      for (const x of [++runs, Object.values(setup).join(', '), mine, got.ok ? got.stands : `could not measure (${got.stands})`, got.attempts.filter(a => !a.counted).length, fps.toFixed(0), `${Math.round(got.seen * 100)}%`]) { const td = document.createElement('td'); td.textContent = String(x); tr.append(td) }
      $('rows').prepend(tr); show(saved.every(r => r.ok) ? 'Saved. Change the setup and start the next run.' : 'Saving failed. Tell Claude.'); go.disabled = false
    }
  }
}
start().catch(e => show(`Could not start: ${e instanceof Error ? e.message : e}`))

// The demonstration figure: sitting to standing and back, seen from the side.
const demo = document.getElementById('demo')!, line = (x1: number, y1: number, x2: number, y2: number, c = '#14523f') => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="5" stroke-linecap="round"/>`
const still = matchMedia('(prefers-reduced-motion: reduce)').matches
const pose = (h: number) => {
  const hx = 40 + 22 * h, hy = 70 - 22 * h, kx = 65, ky = 72 - 2 * h, sx = hx + 9 * Math.sin(h * Math.PI), sy = hy - 30
  demo.innerHTML = line(28, 76, 50, 76, '#a07a4a') + line(28, 76, 28, 104, '#a07a4a') + line(50, 76, 50, 104, '#a07a4a') + line(28, 76, 28, 44, '#a07a4a')
    + line(hx, hy, kx, ky) + line(kx, ky, 63, 102) + line(63, 102, 73, 102) + line(hx, hy, sx, sy) + line(sx, sy + 4, sx + 9, sy + 14) + line(sx + 9, sy + 14, sx + 1, sy + 9) + `<circle cx="${sx + 1}" cy="${sy - 10}" r="7" fill="#14523f"/>`
}
const beat = (t: number) => { pose(Math.min(1, Math.max(0, 0.5 - 0.8 * Math.cos((t / 2600) * 2 * Math.PI)))); if (!still) requestAnimationFrame(beat) }
beat(0)
