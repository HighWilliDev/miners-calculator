import { createContext, type ComponentChildren } from 'preact'
import { useContext, useMemo } from 'preact/hooks'
import { Catalog, availability, buyable, craftable, money, pct, type Gadget, type GemLaser, type Laser, type Module, type OrePod, type Rarity, type Ship, type Source } from '../logic/data'
import type { AppState } from '../logic/state'
import { GearGlyph, gearTint, moduleGear, type Gear } from './gear'

export const C = { atmos: '#5AB4F0', glow: '#9FD6FF', lav: '#AFA3D6', peach: '#F0A98C', mint: '#6FD6B5', rose: '#FF7A8A', text: '#E7EEF7', muted: '#B9C8DC', panel2: '#12233A' }
export const Good = C.mint, Warn = C.peach, Bad = C.rose, Accent = C.atmos

export const rarityColor = (r: Rarity) =>
  ({ COMMON: '#B7C3D4', UNCOMMON: '#7FD9A8', RARE: '#6FB6FF', EPIC: C.lav, LEGENDARY: '#F5C27A', GEM: '#7FE3E8' })[r]
export const alpha = (hex: string, a: number) => hex + Math.round(a * 255).toString(16).padStart(2, '0')

// ---------------- Контекст приложения ----------------
export type Item =
  | { kind: 'L'; laser: Laser } | { kind: 'M'; module: Module } | { kind: 'G'; gadget: Gadget }
  | { kind: 'S'; ship: Ship } | { kind: 'P'; pod: OrePod } | { kind: 'GL'; laser: GemLaser }
export interface Ctx { st: AppState; set: (p: Partial<AppState> | ((s: AppState) => Partial<AppState>)) => void; info: (i: Item) => void }
export const AppCtx = createContext<Ctx>(null as any)
export const useApp = () => useContext(AppCtx)

/** Убрать клавиатуру: ввод завершён. */
export const hideKeyboard = () => (document.activeElement as HTMLElement | null)?.blur?.()

export const itemGear = (i: Item): Gear | null =>
  i.kind === 'L' || i.kind === 'GL' ? 'LASER' : i.kind === 'M' ? moduleGear(i.module) : i.kind === 'G' ? 'GADGET' : i.kind === 'P' ? 'POD' : null

// ---------------- Текст с нажимаемыми названиями предметов ----------------
const itemByName = new Map<string, Item>([
  ...Catalog.gadgets.map(g => [g.name, { kind: 'G', gadget: g }] as [string, Item]),
  ...Catalog.modules.map(m => [m.name, { kind: 'M', module: m }] as [string, Item]),
  ...Catalog.lasers.map(l => [l.name, { kind: 'L', laser: l }] as [string, Item]),
])
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
// Самые длинные названия первыми (Helix II раньше Helix I); границы — не буква и не цифра.
const itemRegex = new RegExp('(?<![\\p{L}\\d])(' + [...itemByName.keys()].sort((a, b) => b.length - a.length).map(esc).join('|') + ')(?![\\p{L}\\d])', 'gu')

/** Мелкий текст. Названия гаджетов, модулей и лазеров нажимаются — открывается карточка «где купить / крафт». */
export function Small({ children, color, style }: { children: string; color?: string; style?: any }) {
  const { info } = useApp()
  const parts = useMemo(() => {
    const out: (string | { name: string; item: Item })[] = []
    let last = 0
    for (const m of children.matchAll(itemRegex)) {
      out.push(children.slice(last, m.index))
      out.push({ name: m[0], item: itemByName.get(m[0])! })
      last = m.index! + m[0].length
    }
    out.push(children.slice(last))
    return out
  }, [children])
  return (
    <div class="small" style={{ color, ...style }}>
      {parts.map(p => (typeof p === 'string' ? p : <a style={{ color: gearTint[itemGear(p.item) ?? 'LASER'] }} onClick={() => info(p.item)}>{p.name}</a>))}
    </div>
  )
}

export function Card({ title, leading, trailing, children, lav }: { title: string; leading?: ComponentChildren; trailing?: ComponentChildren; children: ComponentChildren; lav?: boolean }) {
  return (
    <div class={'hud card' + (lav ? ' lav' : '')}>
      <div class="card-head">
        {leading ?? <span class="bar" />}
        <span class="card-title">{title}</span>
        {trailing}
      </div>
      {children}
    </div>
  )
}

export function Tag({ text, color, onClick }: { text: string; color: string; onClick?: () => void }) {
  return onClick ? <button class="tag" style={{ background: color }} onClick={onClick}>{text}</button> : <span class="tag" style={{ background: color }}>{text}</span>
}

/** Выпадающий список: на iPhone открывается системное колесо выбора. */
export function Picker<T>({ label = '', items, selected, title, onPick }: { label?: string; items: T[]; selected: T; title: (t: T) => string; onPick: (t: T) => void }) {
  const idx = Math.max(0, items.indexOf(selected))
  return (
    <label class="picker">
      <span>{label}{title(selected)}</span>
      <select value={idx} onChange={e => onPick(items[Number((e.target as HTMLSelectElement).value)])}>
        {items.map((it, i) => <option value={i}>{title(it)}</option>)}
      </select>
    </label>
  )
}

export function Dialog({ title, icon, onClose, actions, children }: { title: string; icon?: ComponentChildren; onClose: () => void; actions?: ComponentChildren; children: ComponentChildren }) {
  return (
    <div class="overlay" onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div class="dialog">
        <h2>{icon}{title}</h2>
        <div class="body">{children}</div>
        <div class="actions">{actions ?? <button class="tbtn" onClick={onClose}>Закрыть</button>}</div>
      </div>
    </div>
  )
}

export function CrewSelector() {
  const { st, set } = useApp()
  return (
    <span class="row">
      <span style={{ fontSize: 13 }}>Экипаж:</span>
      <span class="seg">{[1, 2, 3, 4].map(n => <button class={st.crew === n ? 'on' : ''} onClick={() => set({ crew: n })}>{n}</button>)}</span>
    </span>
  )
}

export function Switch({ on }: { on: boolean }) { return <span class={'switch' + (on ? ' on' : '')} /> }

// ---------------- Карточка предмета ----------------
export function priceLabel(s: Source, stock: boolean): string {
  if (stock) return 'стоковый'
  if (s.price != null && s.reward != null) return `${money(s.price)} / награда Recco`
  if (s.price != null && craftable(s)) return `${money(s.price)} / крафт`
  if (s.price != null) return money(s.price)
  if (craftable(s)) return 'только крафт'
  return 'нет в продаже'
}

export const laserStats = (l: Laser) => [
  `Мощность ${l.minPower}–${l.maxPower}, слотов модулей: ${l.slots}`,
  `Сопротивление ${pct(l.resist)}, нестабильность ${pct(l.instab)}, окно ${pct(l.window)}`,
  `Скорость заряда ${pct(l.chargeRate)}, инертные ${pct(l.inert)}, извлечение ${Math.trunc(l.extract)}`,
  `Дальность: оптимальная ${l.optRange} м, максимальная ${l.maxRange} м`,
  ...(l.note ? [l.note] : []),
]
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
export function moduleStats(m: Module): string[] {
  const parts = ([['мощность', m.power], ['сопротивление', m.resist], ['нестабильность', m.instab], ['окно', m.window], ['извлечение', m.extract],
    ['скорость заряда', m.chargeRate], ['инертные', m.inert], ['перезаряд', m.overcharge], ['урон при раскалывании', m.shatter]] as [string, number][])
    .filter(([, v]) => v !== 0).map(([n, v]) => `${n} ${pct(v)}`)
  return [cap(parts.join(', ')), ...(m.active ? [`Заряды: ${m.uses} × ${m.duration} с`] : [])]
}
export function gadgetStats(g: Gadget): string[] {
  const parts = ([['сопротивление', g.resist], ['нестабильность', g.instab], ['окно', g.window], ['скорость заряда', g.chargeRate], ['группировка руды', g.cluster]] as [string, number][])
    .filter(([, v]) => v !== 0).map(([n, v]) => `${n} ${pct(v)}`)
  return [cap(parts.join(', ')), g.advice, 'Один гаджет на камень: второй приводит к взрыву.']
}
export const shipStats = (s: Ship) => [
  `Экипаж до ${s.maxCrew}; лазеров: ${s.turrets}` + (s.laserSize > 0 ? ` × S${s.laserSize}` : ' (S0/ROC)'),
  ...(s.defaultLasers.length ? ['Стоковые лазеры: ' + s.defaultLasers.map(id => Catalog.laser(id).name).join(', ')] : []),
  `Трюм руды: ${s.stockPod.capacityTotal} SCU (${s.stockPod.podsText})`,
  ...(s.craftedPod ? [`Крафтовые поды: ${s.craftedPod.name}, ${s.craftedPod.capacityTotal} SCU (${s.craftedPod.podsText})`] : []),
  ...s.notes,
]

function SourceBlock({ source }: { source: Source }) {
  const H = ({ t }: { t: string }) => <div style={{ fontSize: 13, color: Accent, marginTop: 6 }}>{t}</div>
  return (
    <>
      <div class="bold" style={{ fontSize: 13 }}>Доступность: {availability(source)}</div>
      {source.note && <Small>{source.note}</Small>}
      {source.reward && <><H t="Награда за миссию:" /><Small>{source.reward}</Small></>}
      {buyable(source) || source.shops.length ? <><H t="Где купить (aUEC):" />{source.shops.map(s => <Small>{'• ' + s}</Small>)}</> : null}
      {source.recipe && <><H t="Крафт — материалы:" />{source.recipe.materials.map(m => <Small>{'• ' + m}</Small>)}{source.recipe.note && <Small>{source.recipe.note}</Small>}</>}
      {source.blueprint && <><H t="Чертёж:" /><Small>{source.blueprint}</Small></>}
    </>
  )
}

export function ItemInfoDialog({ item, onClose }: { item: Item; onClose: () => void }) {
  const [title, stats, source] =
    item.kind === 'L' ? [`${item.laser.name} (S${item.laser.size}, ${item.laser.maker})`, laserStats(item.laser), item.laser.source]
    : item.kind === 'M' ? [item.module.name + (item.module.active ? ' (активный)' : ' (пассивный)'), moduleStats(item.module), item.module.source]
    : item.kind === 'G' ? [item.gadget.name + ' (гаджет на камень)', gadgetStats(item.gadget), item.gadget.source]
    : item.kind === 'S' ? [item.ship.name, shipStats(item.ship), item.ship.source]
    : item.kind === 'P' ? [item.pod.name, [`Ёмкость: ${item.pod.capacityTotal} SCU (${item.pod.podsText})`], item.pod.source]
    : [item.laser.name + ' (S0)', ['Техника: ' + item.laser.vehicle, ...item.laser.stats], item.laser.source]
  const g = itemGear(item)
  return (
    <Dialog title={title} icon={g && <GearGlyph gear={g} />} onClose={onClose}>
      {stats.map(s => <Small color={C.text}>{s}</Small>)}
      <div style={{ height: 8 }} />
      <SourceBlock source={source} />
    </Dialog>
  )
}
