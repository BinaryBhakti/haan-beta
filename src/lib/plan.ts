import type { Bone, Move } from './move.ts'
/** One exercise in a plan: what it is called, how many, how to count it, and one repeat of it to show as a moving figure. */
export type Item = { name: string; target: number; move: Move; figure: number[][] }
export const boneNames: Record<Bone, [string, string]> = {
  back: ['back', 'पीठ'], neck: ['head', 'सिर'],
  leftUpperArm: ['left arm', 'बायाँ हाथ'], rightUpperArm: ['right arm', 'दायाँ हाथ'], leftForearm: ['left forearm', 'बाईं बाँह'], rightForearm: ['right forearm', 'दाईं बाँह'],
  leftThigh: ['left thigh', 'बाईं जाँघ'], rightThigh: ['right thigh', 'दाईं जाँघ'], leftShin: ['left lower leg', 'बायाँ पैर'], rightShin: ['right lower leg', 'दायाँ पैर'],
  leftFoot: ['left foot', 'बायाँ पंजा'], rightFoot: ['right foot', 'दायाँ पंजा'],
}
/** Today where the person is, not in London. */
export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
