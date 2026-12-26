// Короткий код набора руд для оверлея на ПК — перенос OreCode.kt (сверяется с vectors.json).
import raw from '../data/catalog.json'

const ORDER: string[] = (raw as any).oreCodeOrder
const ABC = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
const DATA = 8
// Нечётные веса взаимно просты с 32: любая ошибка в одном символе меняет контрольный.
const check = (v: number[]) => v.reduce((a, x, i) => a + (2 * i + 1) * x, 0) % 32

export function encodeOres(ids: string[]): string {
  let mask = 0n
  for (const id of ids) { const i = ORDER.indexOf(id); if (i >= 0) mask |= 1n << BigInt(i) }
  const v = Array.from({ length: DATA }, (_, k) => Number((mask >> BigInt(5 * (DATA - 1 - k))) & 31n))
  return [...v, check(v)].map(x => ABC[x]).join('').match(/.{3}/g)!.join('-')
}

export function decodeOres(code: string): string[] | null {
  const s = code.toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1')
  if (s.length !== DATA + 1) return null
  const v = [...s].map(c => ABC.indexOf(c))
  if (v.some(x => x < 0) || check(v.slice(0, -1)) !== v[DATA]) return null
  const mask = v.slice(0, -1).reduce((a, x) => (a << 5n) | BigInt(x), 0n)
  return ORDER.filter((_, i) => (mask >> BigInt(i)) & 1n)
}
