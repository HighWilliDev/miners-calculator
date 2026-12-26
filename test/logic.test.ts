// Сверка переноса формул с Android-версией: vectors.json выгружен тестом WebExport из Kotlin.
import { describe, expect, it } from 'vitest'
import vectors from '../src/data/vectors.json'
import { Catalog } from '../src/logic/data'
import { matchSignature, maxMassTons, optimize, reverse, setup, type Priority } from '../src/logic/mining'
import { oreMatches, ruName } from '../src/logic/search'
import { decodeOres, encodeOres } from '../src/logic/oreCode'

type V = typeof vectors

describe('расчёты совпадают с Android-версией', () => {
  it('формула предела по документу MOLE (Helix II)', () => {
    const s = setup('helix_2', ['rieger_c3', 'rieger_c3', 'stampede'])
    expect(maxMassTons([s], 0.4, null, true, false)).toBeGreaterThan(0)
  })

  it('optimize: все сочетания корабль × руды × экипаж × крафт × приоритет', () => {
    for (const c of (vectors as V).optimize) {
      const plans = optimize(Catalog.ship(c.ship), c.ores.map(Catalog.ore), c.crew, c.craft, c.priority as Priority)
      const got = plans.map(p => ({ index: p.index, laser: p.setup.laserId, mods: p.setup.moduleIds, gadget: p.gadget?.id ?? null,
        active: p.active, variant: p.variant, note: p.note, profile: p.goal?.profile ?? null }))
      expect(got, JSON.stringify([c.ship, c.ores, c.crew, c.craft, c.priority])).toEqual(c.plans)
    }
  })

  it('reverse: лучшая и самая дешёвая сборка', () => {
    for (const c of (vectors as V).reverse) {
      const r = reverse(c.mass, c.resist, c.instab, c.crew, c.craft, true)
      const opt = (o: any) => o && { laser: o.setup.laserId, mods: o.setup.moduleIds, gadget: o.gadget?.id ?? null, limit: o.limitTons, price: o.price }
      const got = r.map(x => ({ ship: x.ship.id, party: x.party, best: opt(x.best), cheapest: opt(x.cheapest), reason: x.reason }))
      expect(got.length).toBe(c.results.length)
      got.forEach((g, i) => {
        const e = c.results[i] as any
        expect({ ...g, best: g.best && { ...g.best, limit: 0 }, cheapest: g.cheapest && { ...g.cheapest, limit: 0 } })
          .toEqual({ ...e, best: e.best && { ...e.best, limit: 0 }, cheapest: e.cheapest && { ...e.cheapest, limit: 0 } })
        if (e.best) expect(g.best!.limit).toBeCloseTo(e.best.limit, 9)
      })
    }
  })

  it('сигнатуры', () => {
    for (const [v, exp] of Object.entries((vectors as V).signatures)) {
      expect(matchSignature(Number(v)).map(m => ({ names: m.names, base: m.base, count: m.count }))).toEqual(exp)
    }
  })
})

describe('поиск руд', () => {
  const find = (q: string) => Catalog.ores.filter(o => oreMatches(o, q)).map(o => o.id)
  it('английский, русский, транскрипция, опечатки', () => {
    for (const q of ['Iron', 'iron', 'Железо', 'железо', 'Айрон']) expect(find(q), q).toEqual(['iron'])
    for (const q of ['Quantainium', 'Квантаниум', 'Quantanium', 'квантайниум', 'Кванта']) expect(find(q), q).toEqual(['quantainium'])
    expect(find('Вольфрам')).toEqual(['tungsten'])
    expect(find('лед')).toEqual(['ice'])
  })
  it('у каждой руды есть русское название', () => {
    for (const o of Catalog.ores) expect(ruName(o), o.id).not.toBeNull()
  })
})

describe('код набора руд для оверлея', () => {
  it('совпадает с Android-версией и читается обратно', () => {
    for (const c of (vectors as any).codes) {
      expect(encodeOres(c.ores)).toBe(c.code)
      expect(decodeOres(c.code.toLowerCase().replace(/-/g, ' '))?.sort()).toEqual([...c.ores].sort())
    }
    expect(decodeOres('000-G00-21T')).toBeNull()
  })
})
