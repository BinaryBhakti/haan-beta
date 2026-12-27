import type { Lang } from './ui.tsx'

let audio: AudioContext | undefined
/** Phones only allow sound after a tap, so this is called from the Start button. */
export function wakeSound() { audio ??= new AudioContext(); void audio.resume() }
export function say(text: string, lang: Lang, interrupt = true) {
  if (!('speechSynthesis' in window)) return
  if (interrupt) speechSynthesis.cancel()
  const code = lang === 'hi' ? 'hi-IN' : 'en-IN', u = new SpeechSynthesisUtterance(text)
  u.lang = code; u.rate = 0.95
  const v = speechSynthesis.getVoices(); u.voice = v.find(x => x.lang.replace('_', '-') === code) ?? v.find(x => x.lang.startsWith(lang)) ?? null
  speechSynthesis.speak(u)
}
/** A short bell on every count, for phones without a Hindi voice and for people who hear tones better than words. */
export function bell(high = false) {
  if (!audio) return
  const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime
  o.frequency.value = high ? 1320 : 880; g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.35)
  o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.35)
}
/** Records a short message as text that can be stored with the plan. */
export async function recordVoice(maxMs = 10_000) {
  const mic = await navigator.mediaDevices.getUserMedia({ audio: true }), rec = new MediaRecorder(mic, { audioBitsPerSecond: 24_000 }), parts: Blob[] = []
  rec.ondataavailable = e => parts.push(e.data)
  const done = new Promise<string>((ok, bad) => {
    rec.onstop = () => { mic.getTracks().forEach(t => t.stop()); const r = new FileReader(); r.onload = () => ok(r.result as string); r.onerror = () => bad(r.error); r.readAsDataURL(new Blob(parts, { type: rec.mimeType })) }
  })
  rec.start(); const timer = setTimeout(() => rec.state === 'recording' && rec.stop(), maxMs)
  return { done, stop: () => { clearTimeout(timer); if (rec.state === 'recording') rec.stop() } }
}
