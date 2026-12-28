// Small things remembered on this device only.
export const read = <T,>(k: string, or: T): T => { try { return JSON.parse(localStorage.getItem(k) ?? 'null') ?? or } catch { return or } }
export const write = (k: string, v: unknown) => { try { if (v === undefined) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)) } catch { /* a full or blocked store must not stop anything */ } }

/** Plans opened on this device, so a lost link is not the end. `f` is the family's page, `p` the parent's. */
export type Mine = { kind: 'f' | 'p'; token: string; name: string }
export const mine = () => read<Mine[]>('hb:mine', []).filter(m => (m.kind === 'f' || m.kind === 'p') && /^[0-9a-f]{64}$/.test(m.token))
export const forget = (token: string) => write('hb:mine', mine().filter(m => m.token !== token))
export const remember = (m: Mine) => write('hb:mine', [m, ...mine().filter(x => x.token !== m.token)].slice(0, 8))
