// Справочные данные Star Citizen 5.0. catalog.json выгружается из Android-версии (тест WebExport),
// поэтому числа и тексты в обеих версиях одинаковые.
import raw from '../data/catalog.json'

export type StarSystem = 'STANTON' | 'PYRO' | 'NYX'
export const SYSTEMS: { id: StarSystem; title: string }[] = [
  { id: 'STANTON', title: 'Stanton' }, { id: 'PYRO', title: 'Pyro' }, { id: 'NYX', title: 'Nyx' },
]
export type Rarity = 'COMMON' | 'UNCOMMON' | 'RARE' | 'EPIC' | 'LEGENDARY' | 'GEM'
export const RARITY: Record<Rarity, { title: string; rank: number }> = {
  COMMON: { title: 'Common', rank: 0 }, UNCOMMON: { title: 'Uncommon', rank: 1 }, RARE: { title: 'Rare', rank: 2 },
  EPIC: { title: 'Epic', rank: 3 }, LEGENDARY: { title: 'Legendary', rank: 4 }, GEM: { title: 'Самоцвет', rank: 5 },
}
export type MineMethod = 'SHIP' | 'ROC' | 'HAND' | 'ROC_HAND'
export const METHOD: Record<MineMethod, string> = { SHIP: 'Корабль', ROC: 'ROC', HAND: 'Вручную', ROC_HAND: 'ROC / вручную' }
export type Deposit = 'ASTEROID' | 'SURFACE' | 'BOTH' | 'CAVE'
export const DEPOSIT: Record<Deposit, string> = {
  ASTEROID: 'астероиды', SURFACE: 'поверхность', BOTH: 'астероиды и поверхность', CAVE: 'пещеры / поверхность',
}

export interface Recipe { materials: string[]; note: string | null }
export interface Source {
  price: number | null; shops: string[]; recipe: Recipe | null; blueprint: string | null; note: string | null; reward: string | null
}
export interface Location { system: StarSystem; place: string; share: string | null }
export interface Ore {
  id: string; name: string; rarity: Rarity; method: MineMethod; deposit: Deposit
  oreResist: number; oreInstab: number; rockResist: number; rockInstab: number; rockEstimated: boolean
  price: number | null; recipes: number | null; signature: number | null; signatureNote: string | null
  cluster: string | null; locations: Location[]; unitPrice: boolean
  /** Больше камней в скоплении не бывает (cryon.rocks, 5.0); меньше — бывает. */
  maxRocks: number
}
export interface Laser {
  id: string; name: string; size: number; maker: string; minPower: number; maxPower: number; slots: number
  resist: number; instab: number; window: number; chargeRate: number; inert: number; extract: number
  optRange: number; maxRange: number; source: Source; note: string | null
}
export interface Module {
  id: string; name: string; active: boolean; power: number; extract: number; resist: number; instab: number; window: number
  chargeRate: number; inert: number; overcharge: number; shatter: number; uses: number; duration: number; source: Source
}
export interface Gadget {
  id: string; name: string; resist: number; instab: number; window: number; chargeRate: number; cluster: number; source: Source; advice: string
}
export interface GemLaser { name: string; vehicle: string; stats: string[]; source: Source }
export interface OrePod { name: string; capacityTotal: number; podsText: string; source: Source }
export interface Ship {
  id: string; name: string; maker: string; maxCrew: number; turrets: number; laserSize: number; defaultLasers: string[]
  swappable: boolean; gemsOnly: boolean; stockPod: OrePod; craftedPod: OrePod | null; source: Source; notes: string[]
}

interface Raw {
  lasers: Laser[]; gemLasers: GemLaser[]; modules: Module[]; gadgets: Gadget[]; ships: Ship[]; ores: Ore[]; otherSignatures: [string, number][]
}
const data = raw as unknown as Raw

export const Catalog = {
  lasers: data.lasers,
  gemLasers: data.gemLasers,
  modules: data.modules,
  gadgets: data.gadgets,
  ships: data.ships,
  ores: data.ores,
  otherSignatures: data.otherSignatures,
  laser: (id: string) => data.lasers.find(l => l.id === id)!,
  module: (id: string) => data.modules.find(m => m.id === id)!,
  gadget: (id: string) => data.gadgets.find(g => g.id === id)!,
  ore: (id: string) => data.ores.find(o => o.id === id)!,
  ship: (id: string) => data.ships.find(s => s.id === id)!,
  lasersOfSize: (size: number) => data.lasers.filter(l => l.size === size),
}

export const buyable = (s: Source) => s.price != null && s.shops.length > 0
export const craftable = (s: Source) => s.recipe != null
export function availability(s: Source): string {
  const b = buyable(s), c = craftable(s)
  if (b && s.reward != null) return 'покупка; вариант Alliance — награда за миссию'
  if (s.reward != null) return 'награда за миссию'
  if (b && c) return 'покупка и крафт'
  if (b) return 'только покупка'
  if (c) return 'только крафт'
  return 'нет в продаже (стоковое / добыча)'
}

/** Сколько лазеров одновременно работают по камню при данном экипаже. */
export const activeLasers = (ship: Ship, crew: number) => Math.min(ship.turrets, Math.max(1, crew))

export const priceText = (o: Ore) => (o.price == null ? null : money(o.price) + (o.unitPrice ? ' aUEC/ед.' : ' aUEC/SCU'))

export const fmt1 = (v: number) => (v >= 100 ? String(Math.round(v)) : v.toFixed(1).replace('.', ','))
export const pct = (v: number) => (v > 0 ? '+' : '') + Math.round(v * 100) + '%'
export const money = (v: number) => String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
