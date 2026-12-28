import type { Item } from './plan.ts'

export type Plan = { name: string; from: string; note: string; times: number; voice?: string; items: Item[] }
export type Result = { name: string; n: number; target: number; day: string; stop: 'done' | 'early' | 'pain'; heights: number[]; seen: number; chair?: true }
export type Session = { id: string; at: string; body: Result; replay: boolean }
export type Family = { plan: Plan; sessions: Session[] }

const hex = (b: ArrayBuffer | Uint8Array<ArrayBuffer>) => Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join('')
export const newToken = () => hex(crypto.getRandomValues(new Uint8Array(32)))
/** The family's link can work out the parent's link; the parent's link cannot be turned back into the family's. */
export const parentToken = async (family: string) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`parent:${family}`)))

// Plain fetch, not the Amplify client: that looks for a signed-in session, and this app has no accounts.
export function connect(url: string, key: string) {
  async function call<T>(fn: string, args: Record<string, unknown>): Promise<T> {
    const res = await fetch(`${url}/rest/rpc/${fn}`, {
      method: 'POST', headers: { apikey: key, 'content-type': 'application/json' }, body: JSON.stringify(args),
      signal: AbortSignal.timeout?.(20_000),
    })
    const text = await res.text()
    if (!res.ok) throw new Error(text || 'network')
    return (text ? JSON.parse(text) : undefined) as T
  }
  return {
    createPlan: async (family: string, body: Plan) => call<void>('create_plan', { p_family: family, p_parent: await parentToken(family), p_body: body }),
    updatePlan: (family: string, body: Plan) => call<void>('update_plan', { p_family: family, p_body: body }),
    getPlan: (parent: string) => call<Plan>('get_plan', { p_parent: parent }),
    getFamily: (family: string) => call<Family>('get_family', { p_family: family }),
    getReplay: (family: string, id: string) => call<number[][] | null>('get_replay', { p_family: family, p_id: id }),
    saveSession: (parent: string, id: string, at: string, body: Result, replay: number[][] | null) =>
      call<void>('save_session', { p_parent: parent, p_id: id, p_at: at, p_body: body, p_replay: replay }),
    clearSessions: (parent: string) => call<void>('clear_sessions', { p_parent: parent }),
    deletePlan: (family: string) => call<void>('delete_plan', { p_family: family }),
  }
}
