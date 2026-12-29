// Joins the recorded screens, titles and (if there) the voice into recordings/film/haan-beta.mp4, and writes captions.
// usage: node scripts/film/cut.mjs   Voice: recordings/film/voice/1.m4a ... 10.m4a, one file per scene; a longer voice makes its scene longer.
import { chromium } from '@playwright/test'
import { execFile, execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { promisify } from 'node:util'
const run = promisify(execFile), dir = import.meta.dirname + '/../../recordings/film/', person = 'Person on camera: Junkes-Cunha et al. 2014, CC BY 2.0, cropped'
const S = JSON.parse(readFileSync(import.meta.dirname + '/scenes.json', 'utf8'))
const font = (n, w, f) => `@font-face{font-family:${n};font-weight:${w};src:url(data:font/woff2;base64,${readFileSync(import.meta.dirname + '/../../' + f).toString('base64')})}`
const css = `${S.fonts.map(f => font(...f)).join('')}*{box-sizing:border-box;margin:0}body{width:1920px;height:1080px;overflow:hidden;font-family:Mukta;color:#1a2140;position:relative}
.hole{position:absolute;left:1270px;top:42px;width:460px;height:996px;border-radius:44px;box-shadow:0 0 0 14px #10152b,0 0 0 3000px #f3e8d0}.wide{position:absolute;inset:0;background:#f3e8d0}
.bar{position:absolute;left:0;top:0;width:1920px;height:26px;background:#bb2118}.t{position:absolute;left:130px;width:980px;top:0;height:1080px;display:flex;flex-direction:column;justify-content:center;gap:30px}.wide+.bar+.t{width:1660px}
h1{font-family:Khand;font-weight:700;font-size:104px;line-height:1.02;color:#1c3a8a}h1 em{font-style:normal;color:#bb2118}p{font-size:42px;line-height:1.35}.s{position:absolute;left:130px;bottom:50px;font-size:25px;color:#4a5272}
.n{display:flex;gap:90px}.n b{display:block;font-family:Khand;font-size:190px;line-height:1;color:#bb2118}.n span{font-size:36px;line-height:1.25;display:block;max-width:440px}`
const secs = f => +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f])
mkdirSync(dir + 'parts', { recursive: true })
const b = await chromium.launch({ channel: 'chrome' }), p = await (await b.newContext({ viewport: { width: 1920, height: 1080 } })).newPage()
for (const [i, s] of S.scenes.entries()) {
  await p.setContent(`<style>${css}</style>${s.clip ? '<div class=hole></div>' : '<div class=wide></div>'}<div class=bar></div><div class=t>${s.show}</div>${s.person || s.small ? `<div class=s>${s.small ?? person}</div>` : ''}`)
  await p.evaluate(() => document.fonts.ready); await p.screenshot({ path: `${dir}parts/${i + 1}.png`, omitBackground: true })
  const v = `${dir}voice/${i + 1}.m4a`; s.voice = existsSync(v) && v; s.len = s.voice ? Math.max(s.secs, secs(v) + 0.8) : s.secs
}
await b.close()
const one = (s, i) => run('ffmpeg', ['-v', 'error', '-y', ...(s.clip ? ['-f', 'concat', '-i', `${dir}raw/${s.clip}/list.txt`] : ['-f', 'lavfi', '-i', 'color=white:s=460x996:r=30']), '-loop', '1', '-framerate', '30', '-i', `${dir}parts/${i + 1}.png`, ...(s.voice ? ['-i', s.voice] : ['-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo']),
  '-filter_complex', `[0:v]${(s.cuts ?? [[s.from ?? 0, 999]]).length > 1 ? `split=${s.cuts.length}${s.cuts.map((_, k) => `[a${k}]`).join('')};${s.cuts.map(([a, z], k) => `[a${k}]trim=${a}:${z},setpts=PTS-STARTPTS[c${k}]`).join(';')};${s.cuts.map((_, k) => `[c${k}]`).join('')}concat=n=${s.cuts.length}` : `trim=start=${s.from ?? 0},setpts=PTS-STARTPTS`},fps=30,scale=460:996:flags=lanczos,setsar=1,tpad=stop_mode=clone:stop=-1,pad=1920:1080:1270:42[v];[v][1:v]overlay,fade=in:0:6,fade=out:st=${(s.len - 0.2).toFixed(2)}:d=0.2,format=yuv420p[o];[2:a]aresample=48000,aformat=channel_layouts=stereo,${s.voice ? 'loudnorm=I=-16:TP=-1.5,aresample=48000,adelay=300:all=1,' : ''}apad[s]`,
  '-map', '[o]', '-map', '[s]', '-t', String(s.len), '-c:v', 'libx264', '-crf', '18', '-preset', 'veryfast', '-threads', '3', '-c:a', 'aac', '-b:a', '160k', `${dir}parts/${i + 1}.mp4`])
for (let i = 0; i < S.scenes.length; i += 3) await Promise.all(S.scenes.slice(i, i + 3).map((s, k) => one(s, i + k)))
writeFileSync(dir + 'parts/all.txt', S.scenes.map((_, i) => `file '${i + 1}.mp4'`).join('\n'))
await run('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-i', dir + 'parts/all.txt', '-c', 'copy', '-movflags', '+faststart', dir + 'haan-beta.mp4'])
// Captions: each scene's words, shared over its time by length.
const at = t => new Date(t * 1000).toISOString().slice(11, 23).replace('.', ','); let t = 0, n = 0, srt = ''
const spoken = existsSync(dir + 'voice/times.json') && JSON.parse(readFileSync(dir + 'voice/times.json', 'utf8')) // written by voice.py
for (const [i, s] of S.scenes.entries()) { if (spoken) { for (const [a, z, l] of spoken[i]) srt += `${++n}\n${at(t + a + 0.3)} --> ${at(t + z + 0.5)}\n${l}\n\n`; t += s.len; continue }
  const lines = s.say.match(/[^.?!:]+[.?!:]+["”]?\s*/g) ?? [s.say], all = s.say.length, room = s.len - 0.6; let u = t + 0.3; for (const l of lines) { const d = room * l.length / all; srt += `${++n}\n${at(u)} --> ${at(u + d)}\n${l.trim()}\n\n`; u += d } t += s.len }
writeFileSync(dir + 'haan-beta.srt', srt); console.log('length', t.toFixed(1), 's; voice for', S.scenes.filter(s => s.voice).length, 'of', S.scenes.length, 'scenes'); if (t >= 175) console.log('TOO LONG: the limit is 3 minutes')
