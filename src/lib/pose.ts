import { PoseLandmarker } from '@mediapipe/tasks-vision'
import type { Point } from './count.ts'
import loader from '@mediapipe/tasks-vision/vision_wasm_internal.js?url'
import wasm from '@mediapipe/tasks-vision/vision_wasm_internal.wasm?url'

/** Everything loads from our own site. The camera picture goes no further than this function. */
export async function openPose() {
  const make = (delegate: 'GPU' | 'CPU') => PoseLandmarker.createFromOptions({ wasmLoaderPath: loader, wasmBinaryPath: wasm },
    { baseOptions: { modelAssetPath: '/pose/pose_landmarker_lite.task', delegate }, runningMode: 'VIDEO', numPoses: 1 })
  const model = await make('GPU').catch(() => make('CPU'))
  return {
    read(video: HTMLVideoElement, now: number): Point[] | null {
      const aspect = video.videoWidth / video.videoHeight // x in the same unit as y, so lengths are true
      const p = model.detectForVideo(video, now).landmarks[0]
      return p ? p.map(q => [q.x * aspect, q.y, q.visibility ?? 0]) : null
    },
    close: () => model.close(),
  }
}
