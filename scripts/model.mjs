// Fetches the body-tracking model (5.8 MB, Apache 2.0) once, so it is served from our own site but not kept in git.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
const file = 'public/pose/pose_landmarker_lite.task', want = '59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a'
const sha = b => createHash('sha256').update(b).digest('hex')
if (!existsSync(file) || sha(readFileSync(file)) !== want) {
  const res = await fetch('https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task')
  const data = Buffer.from(await res.arrayBuffer())
  if (!res.ok || sha(data) !== want) throw new Error('The model could not be downloaded, or it changed.')
  mkdirSync('public/pose', { recursive: true }); writeFileSync(file, data)
}
