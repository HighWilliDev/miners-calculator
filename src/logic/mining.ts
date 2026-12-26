// Расчёты добычи — перенос Mining.kt один в один (сверяется с vectors.json из Android-версии).
import { Catalog, activeLasers, buyable, fmt1, type Gadget, type Ore, type Ship } from './data'

/** Лазер с модулями в одной турели. quality = null — покупной лазер, иначе качество крафта 0..1000. */
export interface LaserSetup { laserId: string; moduleIds: string[]; quality: number | null }
export const setup = (laserId: string, moduleIds: string[] = [], quality: number | null = null): LaserSetup => ({ laserId, moduleIds, quality })
export const setupKey = (s: LaserSetup) => `${s.laserId}|${s.moduleIds.join(',')}|${s.quality ?? ''}`
const lz = (s: LaserSetup) => Catalog.laser(s.laserId)
const mods = (s: LaserSetup) => s.moduleIds.map(Catalog.module)

export type Profile = 'HARD' | 'MEDIUM' | 'SOFT'
export const PROFILES: Profile[] = ['HARD', 'MEDIUM', 'SOFT']
export const PROFILE: Record<Profile, { title: string; role: string; aim: string }> = {
  HARD: { title: 'Твёрдые / легендарные', role: 'взломщик', aim: 'максимум мощности на твёрдых камнях' },
  MEDIUM: { title: 'Средние, капризные', role: 'точный', aim: 'широкое зелёное окно при достаточной мощности' },
  SOFT: { title: 'Мягкие массовые', role: 'производительный', aim: 'максимальная масса камня, затем скорость извлечения' },
}
export type Priority = 'MASS' | 'SPEED' | 'COMFORT'
export const PRIORITIES: Priority[] = ['MASS', 'SPEED', 'COMFORT']
export const PRIORITY: Record<Priority, { title: string; aim: string }> = {
  MASS: { title: 'Максимум массивных камней', aim: 'самые тяжёлые камни выбранных руд при приемлемой сложности раскола' },
  SPEED: { title: 'Максимальная скорость', aim: 'быстрое извлечение и заряд; тяжёлые камни — по возможности' },
  COMFORT: { title: 'Комфорт раскола', aim: 'широкое зелёное окно и низкая нестабильность; масса — по возможности' },
}

export interface Goal { profile: Profile; resist: number; instab: number; ores: Ore[] }

// m_max = P · (a − b·R·M), кг. Коэффициенты по калькулятору GrimHEX (CIG формулу не публиковала).
export const A_ACTIVE = 5.41, B_ACTIVE = 5.21, A_PASSIVE = 5.18, B_PASSIVE = 4.98
export const MIN_MASS_PER_POWER = 5.7
export const SAFETY = 0.9

const prod = <T>(xs: T[], f: (x: T) => number) => xs.reduce((a, x) => a * f(x), 1)

export function qualityMult(q: number | null): number {
  if (q == null) return 1
  return q >= 500 ? 1 + (0.44 * (q - 500)) / 500 : 1 - (0.36 * (500 - q)) / 500
}
export const powerMult = (s: LaserSetup, withActive = true) =>
  prod(mods(s).filter(m => withActive || !m.active), m => 1 + m.power) * qualityMult(s.quality)
export const power = (s: LaserSetup, withActive = true) => lz(s).maxPower * powerMult(s, withActive)
export const minPower = (s: LaserSetup) => lz(s).minPower * powerMult(s, false)
export const resistMult = (s: LaserSetup, g: Gadget | null, withActive = true) =>
  (1 + lz(s).resist) * prod(mods(s).filter(m => withActive || !m.active), m => 1 + m.resist) * (1 + (g?.resist ?? 0))
export const windowMult = (s: LaserSetup, g: Gadget | null) => (1 + lz(s).window) * prod(mods(s), m => 1 + m.window) * (1 + (g?.window ?? 0))
export const instabMult = (s: LaserSetup, g: Gadget | null) => (1 + lz(s).instab) * prod(mods(s), m => 1 + m.instab) * (1 + (g?.instab ?? 0))
export const extraction = (s: LaserSetup) => lz(s).extract * prod(mods(s), m => 1 + m.extract)
export const hasActive = (s: LaserSetup) => mods(s).some(m => m.active)

/** Сколько руды можно расколоть одним лазером, кг (без запаса). */
export function maxMassSingle(s: LaserSetup, rockResist: number, g: Gadget | null, withActive = true): number {
  const active = withActive && hasActive(s)
  const a = active ? A_ACTIVE : A_PASSIVE
  const b = active ? B_ACTIVE : B_PASSIVE
  const r = Math.max(0, rockResist)
  return Math.max(0, power(s, withActive) * (a - b * r * resistMult(s, g, withActive)))
}
/** Предел для нескольких лазеров по одному камню (мощности складываются), т. */
export const maxMassTons = (setups: LaserSetup[], rockResist: number, g: Gadget | null, withActive = true, safety = true) =>
  (setups.reduce((acc, s) => acc + maxMassSingle(s, rockResist, g, withActive), 0) / 1000) * (safety ? SAFETY : 1)
export const minMassTons = (s: LaserSetup) => (minPower(s) * MIN_MASS_PER_POWER) / 1000

export function profileOf(o: Ore): Profile {
  if (o.rockResist >= 0.5 || o.rarity === 'LEGENDARY') return 'HARD'
  if (o.rockResist >= 0.15 && o.rockInstab >= 200) return 'MEDIUM'
  return 'SOFT'
}
export function goalsFor(ores: Ore[]): Goal[] {
  const ship = ores.filter(o => o.method === 'SHIP')
  const out: Goal[] = []
  for (const p of PROFILES) {
    const g = ship.filter(o => profileOf(o) === p)
    if (g.length) out.push({ profile: p, resist: Math.max(...g.map(o => o.rockResist)), instab: Math.max(...g.map(o => o.rockInstab)), ores: g })
  }
  return out
}
export function mergedGoal(ores: Ore[]): Goal | null {
  const goals = goalsFor(ores)
  if (!goals.length) return null
  return { ...goals[0], resist: Math.max(...goals.map(g => g.resist)), instab: Math.max(...goals.map(g => g.instab)), ores: goals.flatMap(g => g.ores) }
}

// ---------------- Перебор модулей ----------------
const comboCache = new Map<string, string[][]>()
/** Все наборы модулей (с повторами) до заданного числа слотов, не больше одного активного. */
export function moduleCombos(slots: number, allowCraft: boolean, maxActive = 1): string[][] {
  const key = `${slots}|${allowCraft}|${maxActive}`
  const hit = comboCache.get(key)
  if (hit) return hit
  const c = Catalog.modules.filter(m => allowCraft || buyable(m.source))
  const out: string[][] = []
  const rec = (start: number, cur: typeof c) => {
    out.push(cur.map(m => m.id))
    if (cur.length === slots) return
    for (let i = start; i < c.length; i++) {
      const m = c[i]
      if (m.active && cur.filter(x => x.active).length >= maxActive) continue
      rec(i, [...cur, m])
    }
  }
  rec(0, [])
  comboCache.set(key, out)
  return out
}

export const setupPrice = (s: LaserSetup, stockLaserId: string | null) =>
  (s.laserId === stockLaserId ? 0 : lz(s).source.price ?? 0) + mods(s).reduce((a, m) => a + (m.source.price ?? 0), 0)
const activePenalty = (s: LaserSetup) => mods(s).filter(m => m.active).reduce((a, m) => a + 0.05 + 0.25 * (1 - Math.min(m.duration, 60) / 60), 0)
export const chargeMult = (s: LaserSetup) => (1 + lz(s).chargeRate) * prod(mods(s), m => 1 + m.chargeRate)

const ln = Math.log
export function score(s: LaserSetup, goal: Goal, priority: Priority = 'MASS'): number {
  const massA = Math.max(1, maxMassSingle(s, goal.resist, null, true))
  const massP = Math.max(1, maxMassSingle(s, goal.resist, null, false))
  const win = windowMult(s, null)
  const inst = instabMult(s, null)
  const ext = extraction(s)
  const iw = goal.instab / 1000
  const penalty = activePenalty(s)
  let v: number
  if (priority === 'MASS')
    v = 0.7 * ln(massA) + 0.6 * ln(massP) + 0.4 * ln(Math.min(win, 0.6)) + 0.1 * ln(Math.min(win, 1.5)) - 1.0 * iw * ln(inst) + 0.1 * ln(ext) - penalty
  else if (priority === 'SPEED')
    v = 1.0 * ln(ext) + 0.3 * ln(chargeMult(s)) + 0.6 * ln(Math.min(massP, 25000)) + 0.05 * ln(massP) + 0.1 * ln(win) - 0.3 * iw * ln(inst) - 0.5 * penalty
  else
    v = 1.0 * ln(win) - 1.5 * Math.max(iw, 0.2) * ln(inst) + 0.7 * ln(Math.min(massA, 20000)) + 0.4 * ln(Math.min(massP, 20000)) +
      0.05 * ln(massP) + 0.1 * ln(ext) - penalty
  return v - 0.01 * ln(1 + setupPrice(s, null))
}

/** Лучшая сборка лазера заданного размера под цель. */
export function bestSetup(size: number, goal: Goal, allowCraft: boolean, onlyLaser: string | null = null, priority: Priority = 'MASS'): LaserSetup {
  let best: LaserSetup | null = null
  let bestScore = -Infinity
  const lasers = Catalog.lasersOfSize(size).filter(l => onlyLaser == null || l.id === onlyLaser).filter(l => allowCraft || buyable(l.source) || l.id === onlyLaser)
  for (const l of lasers) {
    for (const m of moduleCombos(l.slots, allowCraft)) {
      const s = setup(l.id, m)
      const sc = score(s, goal, priority)
      if (sc > bestScore) { bestScore = sc; best = s }
    }
  }
  return best ?? setup(lasers[0].id)
}

export function gadgetAdvice(goal: Goal): string {
  if (goal.profile === 'HARD') return goal.instab >= 500 ? 'BoreMax, если масса проходит; для тяжёлых камней — Sabir' : 'Sabir для тяжёлых камней'
  if (goal.profile === 'MEDIUM') return 'Обычно не нужен; Sabir — для тяжёлых камней, Waveshift — если окно слишком узкое'
  return 'Не нужен'
}
export const recommendedGadget = (goal: Goal): Gadget | null =>
  goal.profile === 'HARD' ? Catalog.gadget(goal.instab >= 500 ? 'boremax' : 'sabir') : null

export interface TurretPlan {
  index: number; goal: Goal | null; setup: LaserSetup; gadget: Gadget | null; active: boolean; variant: Priority; note: string | null
}
export function altNote(p: Priority): string {
  if (p === 'SPEED') return 'Свободная турель: производительная сборка — максимальная скорость извлечения и заряда'
  if (p === 'COMFORT') return 'Свободная турель: комфортная сборка — широкое окно, низкая нестабильность'
  return 'Свободная турель: силовая сборка — максимум массы камня'
}
const mergeGoals = (a: Goal, b: Goal): Goal => ({
  profile: PROFILES.indexOf(a.profile) <= PROFILES.indexOf(b.profile) ? a.profile : b.profile,
  resist: Math.max(a.resist, b.resist), instab: Math.max(a.instab, b.instab), ores: [...a.ores, ...b.ores],
})

/** Оптимальная конфигурация корабля под выбранные руды и экипаж. */
export function optimize(ship: Ship, ores: Ore[], crew: number, allowCraft: boolean, priority: Priority = 'MASS'): TurretPlan[] {
  if (ship.gemsOnly) return []
  const goals = goalsFor(ores)
  const k = activeLasers(ship, crew)
  const plan = (index: number, goal: Goal | null, s: LaserSetup, gadget: Gadget | null, active: boolean, variant: Priority = priority, note: string | null = null): TurretPlan =>
    ({ index, goal, setup: s, gadget, active, variant, note })
  if (!goals.length) return Array.from({ length: ship.turrets }, (_, i) => plan(i, null, setup(ship.defaultLasers[i]), null, i < k, 'MASS'))
  if (ship.turrets === 1) {
    const g = mergedGoal(ores)!
    return [plan(0, g, bestSetup(ship.laserSize, g, allowCraft, null, priority), recommendedGadget(g), true)]
  }
  const plans: TurretPlan[] = []
  if (crew <= 1) {
    // Соло: основная сборка под каждую группу руд; одинаковые сборки объединяются в одну турель.
    const mains = new Map<string, { s: LaserSetup; g: Goal }>()
    for (const g of goals) {
      const s = bestSetup(ship.laserSize, g, allowCraft, null, priority)
      const key = setupKey(s)
      const prev = mains.get(key)
      mains.set(key, { s, g: prev ? mergeGoals(prev.g, g) : g })
    }
    for (const { s, g } of [...mains.values()].slice(0, ship.turrets)) plans.push(plan(plans.length, g, s, recommendedGadget(g), plans.length === 0))
  } else {
    // Экипаж: k активных турелей бьют один камень — одинаковая сборка под самую твёрдую группу.
    const g = goals[0]
    const s = bestSetup(ship.laserSize, g, allowCraft, null, priority)
    for (let i = 0; i < k; i++) plans.push(plan(plans.length, g, s, recommendedGadget(g), true))
  }
  // Свободные турели — без повторов: сначала другие группы руд, затем альтернативные задачи (скорость, комфорт).
  const all = mergedGoal(ores)!
  const used = new Set(plans.map(p => setupKey(p.setup)))
  if (crew > 1) for (const g of goals.slice(1)) {
    if (plans.length >= ship.turrets) break
    const s = bestSetup(ship.laserSize, g, allowCraft, null, priority)
    if (!used.has(setupKey(s))) { used.add(setupKey(s)); plans.push(plan(plans.length, g, s, recommendedGadget(g), plans.length < k)) }
  }
  const order: Record<Priority, number> = { SPEED: 0, COMFORT: 1, MASS: 2 }
  for (const alt of PRIORITIES.filter(p => p !== priority).sort((a, b) => order[a] - order[b])) {
    if (plans.length >= ship.turrets) break
    const s = bestSetup(ship.laserSize, all, allowCraft, null, alt)
    if (!used.has(setupKey(s))) { used.add(setupKey(s)); plans.push(plan(plans.length, all, s, recommendedGadget(all), plans.length < k, alt, altNote(alt))) }
  }
  while (plans.length < ship.turrets) {
    plans.push({ ...plans[0], index: plans.length, active: plans.length < k, note: 'Повтор основной сборки: альтернативы совпали с уже стоящими' })
  }
  return plans
}

// ---------------- Обратный режим ----------------
export interface Option {
  ship: Ship; ships: number; lasers: number; setup: LaserSetup; gadget: Gadget | null; limitTons: number; price: number; minMassTons: number; instabEff: number | null
}
export interface ReverseResult { ship: Ship; party: string; best: Option | null; cheapest: Option | null; reason: string | null }

export function reverse(massTons: number, resist: number, instab: number | null, crew: number, allowCraft: boolean, safety = true): ReverseResult[] {
  const gadgets: (Gadget | null)[] = [null, ...['sabir', 'boremax', 'optimax'].map(Catalog.gadget)]
  const results: ReverseResult[] = []
  for (const ship of Catalog.ships.filter(s => !s.gemsOnly)) {
    const parties: [number, number][] = ship.turrets > 1 ? [[1, activeLasers(ship, crew)]] : crew > 1 ? [[1, 1], [crew, crew]] : [[1, 1]]
    for (const [ships, lasers] of parties) {
      let best: Option | null = null
      let cheapest: Option | null = null
      for (const l of Catalog.lasersOfSize(ship.laserSize).filter(l => allowCraft || buyable(l.source) || ship.defaultLasers.includes(l.id))) {
        for (const m of moduleCombos(l.slots, allowCraft)) {
          const s = setup(l.id, m)
          const single = setupPrice(s, ship.defaultLasers[0] ?? null)
          const minM = minMassTons(s)
          for (const g of gadgets) {
            const lim = maxMassTons(Array(lasers).fill(s), resist, g, true, safety)
            const inst = instab == null ? null : instab * instabMult(s, g)
            const price = single * lasers + (g?.source.price ?? 0)
            const opt: Option = { ship, ships, lasers, setup: s, gadget: g, limitTons: lim, price, minMassTons: minM, instabEff: inst }
            if (best == null || lim > best.limitTons) best = opt
            const ok = lim >= massTons && minM * lasers <= massTons && (inst == null || inst <= 700)
            if (ok && (cheapest == null || price < cheapest.price || (price === cheapest.price && lim > cheapest.limitTons))) cheapest = opt
          }
        }
      }
      const party = ship.turrets > 1 && lasers === 1 ? 'соло, 1 лазер'
        : ship.turrets > 1 ? `экипаж ${crew}, лазеров по камню: ${lasers}`
        : ships === 1 ? 'соло' : `${ships} корабля по 1 игроку, лазеры складываются`
      const reason = cheapest != null ? null
        : best != null && best.limitTons < massTons ? `Не хватает мощности: максимум ${fmt1(best.limitTons)} т`
        : 'Нет подходящей сборки: нестабильность или слишком лёгкий камень'
      results.push({ ship, party, best, cheapest, reason })
    }
  }
  return results.sort((a, b) => Catalog.ships.indexOf(a.ship) - Catalog.ships.indexOf(b.ship))
}

// ---------------- Сигнатуры ----------------
export interface SigMatch { names: string[]; base: number; count: number; ores: Ore[] }
export function signatureBases(): [number, Ore[]][] {
  const m = new Map<number, Ore[]>()
  for (const o of Catalog.ores) if (o.signature != null) m.set(o.signature, [...(m.get(o.signature) ?? []), o])
  return [...m.entries()].sort((a, b) => a[0] - b[0])
}
export function matchSignature(value: number, maxCount = 20): SigMatch[] {
  if (value <= 0) return []
  const tol = Math.max(10, value * 0.0025)
  const out: SigMatch[] = []
  // руда — только если столько камней в её скоплении бывает: 9510 — не Quantainium ×3
  for (const [base, ores] of signatureBases()) {
    const top = Math.max(...ores.map(o => o.maxRocks))
    for (let n = 1; n <= top; n++) if (Math.abs(value - base * n) <= tol) {
      const ok = ores.filter(o => o.maxRocks >= n)
      out.push({ names: ok.map(o => o.name), base, count: n, ores: ok })
    }
  }
  for (const [name, base] of Catalog.otherSignatures) for (let n = 1; n <= maxCount; n++) if (Math.abs(value - base * n) <= tol) out.push({ names: [name], base, count: n, ores: [] })
  return out.sort((a, b) => a.count - b.count)
}
