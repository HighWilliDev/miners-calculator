// Состояние приложения с сохранением в localStorage (те же настройки, что в Android-версии).
import { Catalog, SYSTEMS, type Ore, type StarSystem } from './data'
import { optimize, setup, type LaserSetup, type Priority, type TurretPlan } from './mining'

/** Ручная замена в турели: лазер с модулями, качество крафта и гаджет. */
export interface Override { setup: LaserSetup; gadgetId: string | null }

export interface AppState {
  shipId: string; crew: number; selectedOres: string[]; systems: StarSystem[]; priority: Priority
  allowCraft: boolean; safety: boolean; tab: number; podCrafted: boolean; keepScreenOn: boolean
  revMass: string; revResist: string; revInstab: string; revOre: string
  /** ключ — "shipId:турель" */
  overrides: Record<string, Override>
}

const KEY = 'miners-calculator'
export const defaults: AppState = {
  shipId: 'prospector', crew: 1, selectedOres: ['iron'], systems: SYSTEMS.map(s => s.id), priority: 'MASS',
  allowCraft: false, safety: true, tab: 0, podCrafted: false, keepScreenOn: true,
  revMass: '25', revResist: '40', revInstab: '', revOre: '', overrides: {},
}

export function load(): AppState {
  try {
    const s = { ...defaults, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') } as AppState
    // Устаревшие id после обновления данных отбрасываются, как в Android-версии
    if (!Catalog.ships.some(x => x.id === s.shipId)) s.shipId = defaults.shipId
    s.selectedOres = s.selectedOres.filter(id => Catalog.ores.some(o => o.id === id))
    for (const [k, o] of Object.entries(s.overrides)) {
      const ok = Catalog.lasers.some(l => l.id === o.setup.laserId) && o.setup.moduleIds.every(m => Catalog.modules.some(x => x.id === m)) &&
        (o.gadgetId == null || Catalog.gadgets.some(g => g.id === o.gadgetId))
      if (!ok) delete s.overrides[k]
    }
    return s
  } catch {
    return { ...defaults }
  }
}
export const save = (s: AppState) => { try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* приватный режим */ } }

export const shipOf = (s: AppState) => Catalog.ship(s.shipId)
export const oresOf = (s: AppState): Ore[] => s.selectedOres.map(id => Catalog.ores.find(o => o.id === id)).filter((o): o is Ore => !!o)
export const effectiveSystems = (s: AppState): StarSystem[] => (s.systems.length ? s.systems : SYSTEMS.map(x => x.id))
export const turretKey = (s: AppState, i: number) => `${s.shipId}:${i}`

/** Автоподбор с кэшем: перебор сборок занимает десятки миллисекунд. */
let cache: { key: string; plans: TurretPlan[] } | null = null
export function autoPlans(s: AppState): TurretPlan[] {
  const key = [s.shipId, s.selectedOres.join(','), s.crew, s.allowCraft, s.priority].join('|')
  if (cache?.key !== key) cache = { key, plans: optimize(shipOf(s), oresOf(s), s.crew, s.allowCraft, s.priority) }
  return cache.plans
}
/** Итоговые турели: автоподбор с учётом ручных замен. */
export function plans(s: AppState): TurretPlan[] {
  return autoPlans(s).map(p => {
    const ov = s.overrides[turretKey(s, p.index)]
    return ov ? { ...p, setup: setup(ov.setup.laserId, ov.setup.moduleIds, ov.setup.quality), gadget: ov.gadgetId ? Catalog.gadget(ov.gadgetId) : null } : p
  })
}
