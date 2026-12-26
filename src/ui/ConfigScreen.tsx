import { useEffect, useMemo, useState } from 'preact/hooks'
import { Catalog, METHOD, RARITY, SYSTEMS, activeLasers, buyable, craftable, fmt1, money, priceText, type Gadget, type Module, type Ore, type Ship } from '../logic/data'
import {
  PRIORITIES, PRIORITY, PROFILE, extraction, gadgetAdvice, instabMult, maxMassTons, minMassTons, power, profileOf, resistMult, setup, setupPrice,
  windowMult, type LaserSetup, type TurretPlan, qualityMult,
} from '../logic/mining'
import { ruName, oreMatches } from '../logic/search'
import { effectiveSystems, oresOf, plans as plansOf, shipOf, turretKey, type AppState } from '../logic/state'
import { Accent, Bad, C, Card, CrewSelector, Dialog, Good, Picker, Small, Switch, Tag, Warn, alpha, hideKeyboard, priceLabel, rarityColor, useApp } from './components'
import { GearChip, GearGlyph, hash, moduleGear, type Gear } from './gear'
import { SigTable } from './SigTable'

export function ConfigScreen() {
  const { st, set } = useApp()
  const ship = shipOf(st)
  const ores = oresOf(st)
  const [pick, setPick] = useState(false)
  const [edit, setEdit] = useState<number | null>(null)
  const plans = useMemo(() => plansOf(st), [st.shipId, st.selectedOres, st.crew, st.allowCraft, st.priority, st.overrides])
  return (
    <div class="screen">
      <ShipCrewHeader />
      <Card title="Руды и минералы">
        <div class="wrap">
          {ores.map(o => <GearChip text={`${o.name} ✕`} gear="ROCK" color={rarityColor(o.rarity)} seed={hash(o.id)} onClick={() => set({ selectedOres: st.selectedOres.filter(x => x !== o.id) })} />)}
          <Tag text="+ добавить" color={alpha(Accent, 0.7)} onClick={() => setPick(true)} />
        </div>
        {!ores.length && <Small>Выберите одну или несколько руд.</Small>}
      </Card>
      {ship.gemsOnly ? <GemsCard ship={ship} /> : (
        <>
          {plans.map(p => <TurretCard ship={ship} p={p} onEdit={() => setEdit(p.index)} />)}
          <LimitsCard ship={ship} plans={plans} />
          {ores.length > 0 && <Card title="Выбранные руды и текущая конфигурация">{ores.map(o => <OreVerdict ship={ship} plans={plans} o={o} />)}</Card>}
        </>
      )}
      <PodCard ship={ship} />
      {ores.length > 0 && <Card title="Сигнатуры выбранных руд"><MiniSignatures ores={ores} /></Card>}
      {ores.length > 0 && <LocationsCard ores={ores} />}
      {!ship.gemsOnly && <PriorityCard />}
      <ScreenCard />
      {pick && <OrePickerDialog ship={ship} onClose={() => setPick(false)} />}
      {edit != null && plans[edit] && (
        <TurretEditor ship={ship} plan={plans[edit]} onClose={() => setEdit(null)}
          onSave={ov => { set(s => ({ overrides: { ...s.overrides, [turretKey(s, edit)]: ov } })); setEdit(null) }}
          onReset={() => { set(s => { const o = { ...s.overrides }; delete o[turretKey(s, edit)]; return { overrides: o } }); setEdit(null) }} />
      )}
    </div>
  )
}

function ShipCrewHeader() {
  const { st, set } = useApp()
  const [menu, setMenu] = useState(false)
  const ship = shipOf(st)
  const note = ship.turrets > 1 && st.crew === 1 ? 'Соло: по камню работает 1 лазер — каждая турель должна справляться сама.'
    : ship.turrets > 1 ? `Экипаж ${st.crew}: по камню одновременно работают ${activeLasers(ship, st.crew)} лазера.`
    : st.crew > ship.maxCrew ? `Экипаж ${st.crew}: в «Подборе» считается один корабль; в «Камне» — группа из ${st.crew} кораблей.` : null
  return (
    <>
      <div class="row" style={{ padding: '6px 0 4px' }}>
        <Picker items={Catalog.ships} selected={ship} title={s => s.name} onPick={s => set({ shipId: s.id })} />
        <CrewSelector />
        <span class="grow" />
        <span style={{ position: 'relative' }}>
          <button class="tbtn" style={{ fontSize: 22, padding: '2px 4px 2px 8px' }} onClick={() => setMenu(!menu)} aria-label="Настройки">⋮</button>
          {menu && (
            <div class="menu" onClick={() => setMenu(false)}>
              <button onClick={() => set({ allowCraft: !st.allowCraft })}>{(st.allowCraft ? '☑ ' : '☐ ') + 'Учитывать крафтовые предметы'}</button>
              <button onClick={() => set({ safety: !st.safety })}>{(st.safety ? '☑ ' : '☐ ') + 'Запас 10% в пределах массы'}</button>
              <button onClick={() => set({ overrides: {} })}>Сбросить ручные замены</button>
            </div>
          )}
        </span>
      </div>
      {note && <Small color={Warn} style={{ marginBottom: 2 }}>{note}</Small>}
    </>
  )
}

function TurretCard({ ship, p, onEdit }: { ship: Ship; p: TurretPlan; onEdit: () => void }) {
  const { st, info } = useApp()
  const s = p.setup
  const laser = Catalog.laser(s.laserId)
  const mods = s.moduleIds.map(Catalog.module)
  const manual = !!st.overrides[turretKey(st, p.index)]
  const title = (ship.turrets > 1 ? `Турель ${p.index + 1}` : 'Лазер') + (p.goal ? ` · ${PROFILE[p.goal.profile].title}` : '')
  const stock = ship.defaultLasers[p.index] ?? null
  const price = setupPrice(s, stock)
  const craftOnly = [laser.source, ...mods.map(m => m.source)].filter(x => !buyable(x) && craftable(x))
  return (
    <Card title={title} trailing={<>
      {manual && <Tag text="вручную" color={alpha(Warn, 0.6)} />}
      {ship.turrets > 1 && st.crew > 1 && <Tag text={p.active ? 'активна' : 'резерв'} color={alpha(p.active ? Good : C.muted, 0.45)} />}
      <button class="tbtn" onClick={onEdit}>Изменить</button>
    </>}>
      <div class="wrap">
        <GearChip text={laser.name + (s.quality != null ? ` (крафт q${s.quality})` : '')} gear="LASER" onClick={() => info({ kind: 'L', laser })} />
        {mods.map(m => <GearChip text={m.name + (m.active ? ' ⚡' : '')} gear={moduleGear(m)} onClick={() => info({ kind: 'M', module: m })} />)}
        {Array.from({ length: laser.slots - mods.length }, () => <GearChip text="пустой слот" gear="EMPTY" />)}
        {p.gadget && <GearChip text={p.gadget.name} gear="GADGET" onClick={() => info({ kind: 'G', gadget: p.gadget! })} />}
      </div>
      {p.goal && <>
        {p.note && <Small color={C.peach}>{p.note}</Small>}
        <Small color={C.lav}>{'Задача: ' + PRIORITY[p.variant].aim}</Small>
        <Small>{'Для: ' + p.goal.ores.map(o => o.name).join(', ')}</Small>
        <Small>{'Гаджет: ' + gadgetAdvice(p.goal)}</Small>
      </>}
      <Small>{`Мощность ${Math.round(power(s))} (без активных ${Math.round(power(s, false))}), сопротивление ×${resistMult(s, null).toFixed(2)}, ` +
        `окно ×${windowMult(s, null).toFixed(2)}, нестабильность ×${instabMult(s, null).toFixed(2)}, извлечение ${Math.round(extraction(s))}`}</Small>
      <Small>{`Мин. масса камня без перегрева ≈ ${fmt1(minMassTons(s))} т; дальность ${laser.optRange}/${laser.maxRange} м`}</Small>
      <Small>{`Стоимость сборки: ${money(price)} aUEC` + (s.laserId === stock ? ' (лазер стоковый)' : '') +
        (craftOnly.length ? ` + крафт: ${craftOnly.length} шт.` : '') + (p.gadget?.source.price != null ? ` + гаджет ${money(p.gadget.source.price)}` : '')}</Small>
    </Card>
  )
}

/** Границы параметров камней, которые раскалывает текущая конфигурация. */
function LimitsCard({ ship, plans }: { ship: Ship; plans: TurretPlan[] }) {
  const { st, info } = useApp()
  const k = activeLasers(ship, st.crew)
  const options: [string, LaserSetup[]][] = [
    ...(k > 1 ? [[`Все активные (${k})`, plans.filter(p => p.active).map(p => p.setup)] as [string, LaserSetup[]]] : []),
    ...plans.map(p => [ship.turrets > 1 ? `Турель ${p.index + 1}` : 'Лазер', [p.setup]] as [string, LaserSetup[]]),
  ]
  const [sel, setSel] = useState(0)
  const [label, setups] = options[Math.min(sel, options.length - 1)]
  const gadgets: (Gadget | null)[] = [null, ...['boremax', 'sabir', 'optimax'].map(Catalog.gadget)]
  const minR = Math.min(0, ...oresOf(st).filter(o => o.method === 'SHIP').map(o => o.rockResist))
  const idx = options.map((_, i) => i)
  return (
    <Card title="Границы камней: до какой массы колется" trailing={options.length > 1 &&
      <Picker items={idx} selected={Math.min(sel, options.length - 1)} title={i => options[i][0]} onPick={setSel} />}>
      <Small>{label + '; масса в тоннах' + (st.safety ? ', с запасом 10%' : '')}</Small>
      <div class="tscroll">
        <table class="grid limits full">
          <thead><tr>
            <th class="stick" style={{ textAlign: 'left' }}>Сопрот.</th>
            {gadgets.map(g => g ? <th class="link" onClick={() => info({ kind: 'G', gadget: g })}>{g.name}</th> : <th>без гаджета</th>)}
          </tr></thead>
          <tbody>
            {Array.from({ length: 10 }, (_, i) => i / 10).map(r => (
              <tr>
                <td class="stick" style={{ color: C.lav, fontWeight: 700 }}>{Math.round(r * 100)}%</td>
                {gadgets.map(g => <td>{fmt1(maxMassTons(setups, r, g, true, st.safety))}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {minR < 0 && <Small color={C.lav}>Отрицательное сопротивление (мягкие руды) — предел как в строке 0%.</Small>}
      <Small>Расчёт: m = P·(a − b·R·M), коэффициенты калькулятора GrimHEX. Это оценка, не данные CIG. Нажмите на гаджет в шапке — где купить.</Small>
    </Card>
  )
}

/** Что может текущая конфигурация по руде. */
export function OreVerdict({ ship, plans, o }: { ship: Ship; plans: TurretPlan[]; o: Ore }) {
  const { st } = useApp()
  if (o.method !== 'SHIP') return <Small color={Warn}>{`• ${o.name}: ${METHOD[o.method]} — ` + (o.method === 'HAND' ? 'мультитул Pyro RYT с насадкой OreBit' : 'Greycat ROC / ROC-DS')}</Small>
  if (ship.gemsOnly) return <Small color={Bad}>{`• ${o.name}: нужен корабль, а не ROC`}</Small>
  const k = activeLasers(ship, st.crew)
  const prof = profileOf(o)
  const sabir = Catalog.gadget('sabir')
  let line: string
  if (k > 1) {
    const act = plans.filter(p => p.active).map(p => p.setup)
    line = `экипажем (${k} лазера) до ${fmt1(maxMassTons(act, o.rockResist, null, true, st.safety))} т, с Sabir до ${fmt1(maxMassTons(act, o.rockResist, sabir, true, st.safety))} т`
  } else {
    const best = plans.reduce((a, b) => (maxMassTons([b.setup], o.rockResist, null) > maxMassTons([a.setup], o.rockResist, null) ? b : a))
    const own = plans.find(p => p.goal?.profile === prof) ?? best
    line = (ship.turrets > 1 ? `турель ${own.index + 1}: ` : '') +
      `до ${fmt1(maxMassTons([own.setup], o.rockResist, null, true, st.safety))} т, с Sabir до ${fmt1(maxMassTons([own.setup], o.rockResist, sabir, true, st.safety))} т`
  }
  const opt = plans.some(p => p.goal?.profile === prof) || ship.turrets === 1
  return <Small color={opt ? C.text : Warn}>{`• ${o.name} (${RARITY[o.rarity].title}): ${line}` + (opt ? '' : ' (не оптимальная турель)')}</Small>
}

function PodCard({ ship }: { ship: Ship }) {
  const { st, set, info } = useApp()
  return (
    <Card title="Ёмкости для руды">
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
        <GearChip text={`${ship.stockPod.name}: ${ship.stockPod.capacityTotal} SCU`} gear="POD" color={!st.podCrafted ? Good : C.muted}
          onClick={() => { set({ podCrafted: false }); info({ kind: 'P', pod: ship.stockPod }) }} />
        {ship.craftedPod && <GearChip text={`${ship.craftedPod.name}: ${ship.craftedPod.capacityTotal} SCU (крафт)`} gear="POD" color={st.podCrafted ? Good : C.muted}
          onClick={() => { set({ podCrafted: true }); info({ kind: 'P', pod: ship.craftedPod! }) }} />}
      </div>
      {ship.craftedPod && <Small>{`Крафтовые поды: ${ship.craftedPod.podsText}. Нажмите, чтобы увидеть рецепт и чертёж.`}</Small>}
    </Card>
  )
}

function GemsCard({ ship }: { ship: Ship }) {
  const { st, info } = useApp()
  const laserName = ship.id === 'roc_ds' ? 'S00 Hofstede' : ship.id === 'atls_geo' ? 'Lawson' : 'Лазер ROC Mining Arm'
  const laser = Catalog.gemLasers.find(l => l.name === laserName)!
  return (
    <Card title={`${ship.name}: самоцветы`}>
      {ship.notes.map(n => <Small>{n}</Small>)}
      <div style={{ height: 4 }} />
      <GearChip text={laser.name} gear="LASER" onClick={() => info({ kind: 'GL', laser })} />
      {laser.stats.map(s => <Small>{s}</Small>)}
      {ship.id === 'roc_ds' && <Small color={Warn}>{st.crew >= 2 ? `Экипаж ${st.crew}: водитель держит машину, оператор работает турелью — добыча без пересадок.` : 'Соло: машину нужно поставить и пересесть в турель.'}</Small>}
      <div style={{ height: 4 }} />
      {oresOf(st).map(o => {
        const can = o.method === 'ROC' || o.method === 'ROC_HAND'
        return <Small color={can ? C.text : Warn}>{`• ${o.name}: ` + (can ? `добывается ${ship.id === 'atls_geo' ? 'лазером Lawson (по данным Wiki)' : 'этой машиной'}` : 'только вручную (мультитул Pyro RYT + OreBit)') +
          (o.signature != null ? ` · сигнатура ${o.signature} × камни` : '') + (priceText(o) ? ` · ${priceText(o)}` : '')}</Small>
      })}
      <Small color={C.muted}>Пределы массы для S0 не считаются: открытых данных и формулы для наземных лазеров нет.</Small>
    </Card>
  )
}

function MiniSignatures({ ores }: { ores: Ore[] }) {
  const narrow = useNarrow()
  return <>
    <SigTable ores={ores.filter(o => o.signature != null)} byOreColumns={narrow} />
    {ores.filter(o => o.signature == null).map(o => <Small>{`${o.name}: ${o.signatureNote}`}</Small>)}
  </>
}

export function useNarrow() {
  const [narrow, setNarrow] = useState(() => window.innerWidth < 600)
  useEffect(() => { const f = () => setNarrow(window.innerWidth < 600); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f) }, [])
  return narrow
}

export function SystemFilter() {
  const { st, set } = useApp()
  return (
    <span class="wrap">
      {SYSTEMS.map(s => {
        const on = st.systems.includes(s.id)
        return <button class={'chips-filter' + (on ? ' on' : '')} onClick={() => set({ systems: on ? st.systems.filter(x => x !== s.id) : [...st.systems, s.id] })}>{(on ? '✓ ' : '') + s.title}</button>
      })}
    </span>
  )
}

function LocationsCard({ ores }: { ores: Ore[] }) {
  const { st } = useApp()
  const sys = effectiveSystems(st)
  return (
    <Card title="Где добывать">
      <SystemFilter />
      {ores.map(o => {
        const locs = o.locations.filter(l => sys.includes(l.system))
        return <>
          <div class="row" style={{ marginTop: 4 }}><GearGlyph gear="ROCK" color={rarityColor(o.rarity)} seed={hash(o.id)} />
            <span class="bold" style={{ fontSize: 13, color: rarityColor(o.rarity) }}>{o.name}</span></div>
          {!locs.length && <Small>{'  нет в выбранных системах'}</Small>}
          {locs.map(l => <Small>{`  ${SYSTEMS.find(s => s.id === l.system)!.title}: ${l.place}` + (l.share ? ` — ${l.share}` : '')}</Small>)}
        </>
      })}
      <Small>Доля — процент камней с этой рудой в локации (scminer.rocks, патч 5.0). Ни одна система не отмечена — показываются все.</Small>
    </Card>
  )
}

function PriorityCard() {
  const { st, set } = useApp()
  return (
    <Card title="Приоритет подбора">
      {PRIORITIES.map(p => (
        <div class="row pressable" onClick={() => set({ priority: p })} style={{ gap: 0 }}>
          <span class={'radio' + (st.priority === p ? ' on' : '')} />
          <div>
            <div style={{ fontSize: 14, fontWeight: 600 }}>{PRIORITY[p].title + (p === 'MASS' ? ' (по умолчанию)' : '')}</div>
            <Small>{PRIORITY[p].aim}</Small>
          </div>
        </div>
      ))}
      <Small color={C.muted}>Ручные замены в турелях не меняются — нажмите «Изменить» → «Авто», чтобы применить приоритет.</Small>
    </Card>
  )
}

/** Подвал «Подбора»: не гасить экран во время добычи. */
function ScreenCard() {
  const { st, set } = useApp()
  const supported = 'wakeLock' in navigator
  return (
    <Card title="Экран">
      <div class="row pressable" onClick={() => set({ keepScreenOn: !st.keepScreenOn })}>
        <div class="grow">
          <div style={{ fontSize: 14, fontWeight: 600 }}>Не гасить экран</div>
          <Small>{supported ? 'Пока приложение открыто, телефон не уходит в сон — удобно держать рядом во время добычи.'
            : 'Браузер не поддерживает удержание экрана: нужна iOS 16.4 или новее.'}</Small>
        </div>
        <Switch on={st.keepScreenOn} />
      </div>
    </Card>
  )
}

function OrePickerDialog({ ship, onClose }: { ship: Ship; onClose: () => void }) {
  const { st, set } = useApp()
  const [query, setQuery] = useState('')
  const list = Catalog.ores.filter(o => (ship.gemsOnly ? o.method !== 'SHIP' : true)).filter(o => oreMatches(o, query))
    .sort((a, b) => RARITY[b.rarity].rank - RARITY[a.rarity].rank || a.name.localeCompare(b.name))
  const toggle = (o: Ore) => { hideKeyboard(); set(s => ({ selectedOres: s.selectedOres.includes(o.id) ? s.selectedOres.filter(x => x !== o.id) : [...s.selectedOres, o.id] })) }
  return (
    <Dialog title="Руды и минералы" onClose={onClose} actions={<button class="tbtn" onClick={onClose}>Готово</button>}>
      <input class="textfield" type="search" placeholder="Iron, Железо, Айрон" value={query} enterKeyHint="search" autoComplete="off"
        onInput={e => setQuery((e.target as HTMLInputElement).value)} onKeyDown={e => { if (e.key === 'Enter') hideKeyboard() }} />
      <div onTouchMove={hideKeyboard}>
        {list.map(o => {
          const on = st.selectedOres.includes(o.id)
          return (
            // Нажатие по всей строке (галочка, значок, название, подпись) переключает руду.
            <div class="row pressable" style={{ gap: 0 }} onClick={() => toggle(o)}>
              <span class={'check' + (on ? ' on' : '')}>{on ? '✓' : ''}</span>
              <GearGlyph gear="ROCK" color={rarityColor(o.rarity)} seed={hash(o.id)} />
              <div style={{ marginLeft: 6, padding: '4px 0' }}>
                <div><span style={{ color: rarityColor(o.rarity), fontSize: 14 }}>{o.name}</span>
                  {ruName(o) && <span style={{ color: C.muted, fontSize: 12 }}>{'  ' + ruName(o)}</span>}</div>
                <Small>{`${RARITY[o.rarity].title} · ${METHOD[o.method]}` + (priceText(o) ? ` · ${priceText(o)}` : '')}</Small>
              </div>
            </div>
          )
        })}
      </div>
    </Dialog>
  )
}

/** Ручная замена компонентов турели на совместимые. */
function TurretEditor({ ship, plan, onClose, onSave, onReset }: {
  ship: Ship; plan: TurretPlan; onClose: () => void; onSave: (o: { setup: LaserSetup; gadgetId: string | null }) => void; onReset: () => void
}) {
  const { info } = useApp()
  const [laserId, setLaserId] = useState(plan.setup.laserId)
  const laser = Catalog.laser(laserId)
  const [mods, setMods] = useState(plan.setup.moduleIds)
  const [gadget, setGadget] = useState<string | null>(plan.gadget?.id ?? null)
  const [crafted, setCrafted] = useState(plan.setup.quality != null)
  const [quality, setQuality] = useState(plan.setup.quality ?? 700)
  const slots: (string | null)[] = Array.from({ length: laser.slots }, (_, i) => mods[i] ?? null)
  const s = setup(laserId, slots.filter((x): x is string => !!x), crafted ? quality : null)
  const g = gadget ? Catalog.gadget(gadget) : null
  const Head = ({ gear, text }: { gear: Gear; text: string }) => <div class="row" style={{ marginTop: 8, marginBottom: 4 }}><GearGlyph gear={gear} /><span style={{ fontSize: 13, color: gear === 'LASER' ? Accent : gear === 'GADGET' ? Good : C.lav }}>{text}</span></div>
  const ii = (onClick: () => void) => <button class="info-btn" onClick={onClick} aria-label="Карточка предмета">i</button>
  return (
    <Dialog title={ship.turrets > 1 ? `Турель ${plan.index + 1}` : 'Лазер'} onClose={onClose} actions={<>
      <button class="tbtn" onClick={onReset}>Авто</button>
      <button class="tbtn" onClick={onClose}>Отмена</button>
      <button class="tbtn" onClick={() => onSave({ setup: s, gadgetId: gadget })}>Сохранить</button>
    </>}>
      <Head gear="LASER" text={`Лазер (S${ship.laserSize})`} />
      <div class="row">
        <Picker items={Catalog.lasersOfSize(ship.laserSize)} selected={laser} title={l => l.name + ' · ' + priceLabel(l.source, ship.defaultLasers.includes(l.id))}
          onPick={l => { setLaserId(l.id); setMods(mods.slice(0, l.slots)); if (!craftable(l.source)) setCrafted(false) }} />
        {ii(() => info({ kind: 'L', laser }))}
      </div>
      {craftable(laser.source) && <>
        <div class="row pressable" style={{ gap: 0 }} onClick={() => setCrafted(!crafted)}>
          <span class={'check' + (crafted ? ' on' : '')}>{crafted ? '✓' : ''}</span>
          <Small>{`Крафтовый, качество ${quality} → мощность ×${qualityMult(quality).toFixed(2)}`}</Small>
        </div>
        {crafted && <input class="slider" type="range" min={0} max={1000} step={50} value={quality} onInput={e => setQuality(Number((e.target as HTMLInputElement).value))} />}
      </>}
      <Head gear="MODULE" text={`Модули (${laser.slots} слота)`} />
      {laser.slots === 0 && <Small>У этого лазера нет слотов модулей.</Small>}
      {slots.map((cur, i) => (
        <div class="row" style={{ marginBottom: 4 }}>
          <Picker<Module | null> label={`${i + 1}: `} items={[null, ...Catalog.modules]} selected={cur ? Catalog.module(cur) : null}
            title={m => (m ? m.name + (m.active ? ' ⚡' : '') + ' · ' + priceLabel(m.source, false) : '— пусто —')}
            onPick={m => { const l = [...slots]; l[i] = m?.id ?? null; setMods(l.filter((x): x is string => !!x)) }} />
          {cur && ii(() => info({ kind: 'M', module: Catalog.module(cur) }))}
        </div>
      ))}
      <Head gear="GADGET" text="Гаджет на камень" />
      <div class="row">
        <Picker<Gadget | null> items={[null, ...Catalog.gadgets]} selected={g} title={x => (x ? x.name + ' · ' + priceLabel(x.source, false) : 'без гаджета')} onPick={x => setGadget(x?.id ?? null)} />
        {g && ii(() => info({ kind: 'G', gadget: g }))}
      </div>
      <div style={{ height: 6 }} />
      <Small>{`Предел при 30% / 60%: ${fmt1(maxMassTons([s], 0.3, g))} т / ${fmt1(maxMassTons([s], 0.6, g))} т; окно ×${windowMult(s, g).toFixed(2)}, извлечение ${Math.round(extraction(s))}`}</Small>
      <Small>{`Стоимость: ${money(setupPrice(s, ship.defaultLasers[plan.index] ?? null) + (g?.source.price ?? 0))} aUEC`}</Small>
    </Dialog>
  )
}

export type { AppState }
