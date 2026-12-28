// Records the app's own screens as timed frames in recordings/film/raw. usage: node scripts/film/record.mjs <site> [phone|demo]
// The person on camera: Junkes-Cunha et al. 2014, CC BY 2.0, doi 10.1186/1475-925X-13-98 (cropped), as recordings/film/person.mjpeg
import { chromium } from '@playwright/test'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
const [, , base, only] = process.argv, here = import.meta.dirname + '/../../recordings/film/', clip = here + 'person.mjpeg', out = here + 'raw'
const b = await chromium.launch({ channel: 'chrome', args: ['--force-device-scale-factor=2', '--window-size=390,844', '--hide-scrollbars', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${clip}`] })
const open = async (name, w, h) => {
  const p = await (await b.newContext({ viewport: null, locale: 'en-IN' })).newPage(), c = await p.context().newCDPSession(p)
  // A phone held upright gives an upright picture; the pretend camera needs to be told.
  await p.addInitScript(() => { const g = navigator.mediaDevices?.getUserMedia.bind(navigator.mediaDevices); if (g) navigator.mediaDevices.getUserMedia = c => g({ ...c, video: { width: 720, height: 1280 } }) })
  let dir = '', list = []
  c.on('Page.screencastFrame', async f => { c.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); if (!dir) return; const n = String(list.length).padStart(5, '0') + '.jpg'; writeFileSync(dir + n, Buffer.from(f.data, 'base64')); list.push([n, f.metadata.timestamp]) })
  await c.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 0, mobile: true })
  await c.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: w * 2, maxHeight: h * 2 })
  const nudge = () => p.evaluate(() => { document.documentElement.style.outline = document.documentElement.style.outline ? '' : '0 solid transparent' })
  return { p, start: async n => { dir = `${out}/${n}/`; rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true }); list = []; await nudge(); await p.waitForTimeout(80) },
    stop: async () => { const end = Date.now() / 1000, d = dir; dir = ''; if (!list.length) throw Error('no frames ' + d)
      writeFileSync(d + 'list.txt', list.map(([n, t], i) => `file '${n}'\nduration ${Math.max(0.001, (list[i + 1]?.[1] ?? end) - t).toFixed(4)}`).join('\n') + `\nfile '${list.at(-1)[0]}'\n`); console.log(d, list.length, 'frames', (end - list[0][1]).toFixed(1), 's') } }
}
const glide = (p, y, ms) => p.evaluate(([y, ms]) => new Promise(r => { const a = scrollY, t0 = performance.now(); const f = t => { const k = Math.min(1, (t - t0) / ms), e = k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2; scrollTo(0, a + (y - a) * e); k < 1 ? requestAnimationFrame(f) : r() }; requestAnimationFrame(f) }), [y, ms])
const phone = async () => {
  const { p, start, stop } = await open('phone', 390, 844)
  await p.goto(base); await p.waitForTimeout(800); await start('home'); await p.waitForTimeout(3500); await glide(p, 420, 2500); await p.waitForTimeout(4000); await stop()
  await p.goto(base + '/#/new'); await p.getByRole('button', { name: 'Show an exercise' }).click(); await p.getByRole('button', { name: 'Open the camera' }).click(); await p.locator('.outline').waitFor({ timeout: 60000 })
  await start('teach'); await p.getByText('I counted').waitFor({ timeout: 90000 }); await p.waitForTimeout(4500); await stop()
  await p.getByLabel('What do you call it?').fill('Stand from a chair'); await p.getByRole('button', { name: 'Yes, add it' }).click(); for (let i = 0; i < 7; i++) await p.getByRole('button', { name: 'One less' }).click()
  await p.getByRole('button', { name: 'Next' }).click(); await p.getByLabel('What you call them').fill('Papa'); await p.getByLabel('Your name').fill('Asha'); await p.getByLabel('A note').fill('Hold the chair, Papa.'); await p.getByRole('button', { name: 'Next' }).click()
  await p.getByRole('button', { name: 'Save and get the link' }).click(); await p.getByText('Now send this to Papa').waitFor()
  const fam = p.url(), link = await p.getByRole('link', { name: 'Open it on this phone' }).getAttribute('href')
  try {
    await p.goto(link); await p.getByRole('button', { name: 'All right' }).click(); await p.waitForTimeout(500); await start('parent'); await p.waitForTimeout(3500); await stop()
    await p.getByRole('button', { name: /^Start/ }).click(); await p.locator('video').waitFor(); await p.waitForTimeout(600)
    await start('count'); await p.getByText('Well done!').waitFor({ timeout: 90000 }); await p.waitForTimeout(3500); await stop(); await p.waitForTimeout(800)
  } finally { await p.goto(fam); await p.getByRole('button', { name: 'Delete everything' }).click(); await p.getByRole('button', { name: 'Yes, delete' }).click(); await p.getByText('are gone').waitFor(); console.log('test plan deleted') }
}
const demo = async () => {
  const { p, start, stop } = await open('demo', 390, 844)
  await p.goto(base + '/#/demo'); await p.locator('.lesson').waitFor(); await start('learn'); await p.getByRole('button', { name: /Watch it count/ }).waitFor({ timeout: 40000 }); await p.waitForTimeout(3500); await stop()
  await p.getByRole('button', { name: /Watch it count/ }).click(); await start('line'); await p.getByText('This is what the family').waitFor({ timeout: 60000 }); await stop()
  // The chair-test card names a hospital as its source; the video rules allow no other names on screen, so it is left out here.
  await p.locator('section, div').filter({ has: p.getByRole('heading', { name: 'Stands in 30 seconds' }) }).last().evaluate(e => { e.style.display = 'none' })
  await p.waitForTimeout(500); const y = await p.getByRole('heading', { level: 1 }).evaluate(e => e.getBoundingClientRect().top + scrollY - 40); await p.evaluate(y => scrollTo(0, y), y); await start('family'); await p.waitForTimeout(5000)
  const cal = await p.locator('.cal, .calendar').first().evaluate(e => e.getBoundingClientRect().top + scrollY - 8).catch(() => 900); await glide(p, cal, 2500); await p.waitForTimeout(6000); await stop()
}
await Promise.all([only !== 'demo' && phone(), only !== 'phone' && demo()]); await b.close()
