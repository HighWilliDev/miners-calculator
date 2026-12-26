import { useState } from 'preact/hooks'
import { Catalog, DEPOSIT, METHOD, RARITY, SYSTEMS, pct, priceText } from '../logic/data'
import { effectiveSystems, oresOf } from '../logic/state'
import { C, Card, Small, gadgetStats, moduleStats, priceLabel, rarityColor, useApp, type Item } from './components'
import { SystemFilter } from './ConfigScreen'
import { GearGlyph, gearTint, hash, moduleGear, type Gear } from './gear'

export function LocationsScreen() {
  const { st } = useApp()
  const [all, setAll] = useState(!st.selectedOres.length)
  const ores = all ? Catalog.ores : oresOf(st)
  const sys = effectiveSystems(st)
  return (
    <div class="screen">
      <div class="row" style={{ padding: '6px 0 2px', flexWrap: 'wrap' }}>
        <SystemFilter />
        <button class={'chips-filter' + (all ? ' on' : '')} onClick={() => setAll(!all)}>{(all ? '✓ ' : '') + 'Все руды'}</button>
      </div>
      {ores.map(o => {
        const locs = o.locations.filter(l => sys.includes(l.system))
        if (!locs.length) return null
        return (
          <Card title={o.name} leading={<GearGlyph gear="ROCK" color={rarityColor(o.rarity)} seed={hash(o.id)} />}>
            <Small>{`${RARITY[o.rarity].title} · ${METHOD[o.method]} · ${DEPOSIT[o.deposit]}` + (priceText(o) ? ` · ${priceText(o)}` : '') + (o.recipes != null ? ` · рецептов: ${o.recipes}` : '')}</Small>
            {locs.map(l => <Small color={C.text}>{`${SYSTEMS.find(s => s.id === l.system)!.title}: ${l.place}` + (l.share ? ` — ${l.share}` : '')}</Small>)}
          </Card>
        )
      })}
      <Small>Доли: scminer.rocks (патч 5.0), Mining Material Finder. Ни одна система не отмечена — показываются все.</Small>
    </div>
  )
}

function CatalogRow({ name, sub, gear, item }: { name: string; sub: string; gear?: Gear; item: Item }) {
  const { info } = useApp()
  return (
    <div class="row pressable" style={{ alignItems: 'flex-start', padding: '3px 0', gap: 8 }} onClick={() => info(item)}>
      {gear && <span style={{ paddingTop: 2 }}><GearGlyph gear={gear} /></span>}
      <div>
        <div class="bold" style={{ fontSize: 14, color: gear ? gearTint[gear] : C.text }}>{name}</div>
        <div class="small">{sub}</div>
      </div>
    </div>
  )
}

export function CatalogScreen() {
  return (
    <div class="screen">
      <Card title="Корабли и техника">
        {Catalog.ships.map(s => <CatalogRow name={s.name} sub={`${s.maxCrew} экип. · ${priceLabel(s.source, false)} · трюм ${s.stockPod.capacityTotal} SCU`} item={{ kind: 'S', ship: s }} />)}
      </Card>
      {[1, 2].map(size => (
        <Card title={`Лазеры S${size}`}>
          {Catalog.lasersOfSize(size).map(l => <CatalogRow name={l.name} gear="LASER" item={{ kind: 'L', laser: l }}
            sub={`${Math.trunc(l.maxPower)} · сопр. ${pct(l.resist)} · окно ${pct(l.window)} · слотов ${l.slots} · ${priceLabel(l.source, false)}`} />)}
        </Card>
      ))}
      <Card title="Лазеры S0 (наземная техника)">
        {Catalog.gemLasers.map(g => <CatalogRow name={g.name} gear="LASER" sub={`${g.vehicle} · ${priceLabel(g.source, false)}`} item={{ kind: 'GL', laser: g }} />)}
      </Card>
      <Card title="Модули">
        {Catalog.modules.map(m => <CatalogRow name={m.name + (m.active ? ' ⚡' : '')} gear={moduleGear(m)} sub={`${moduleStats(m)[0]} · ${priceLabel(m.source, false)}`} item={{ kind: 'M', module: m }} />)}
      </Card>
      <Card title="Гаджеты">
        {Catalog.gadgets.map(g => <CatalogRow name={g.name} gear="GADGET" sub={`${gadgetStats(g)[0]} · ${priceLabel(g.source, false)}`} item={{ kind: 'G', gadget: g }} />)}
      </Card>
      <Card title="Ёмкости для руды (крафт)">
        {Catalog.ships.map(s => s.craftedPod).filter((p, i, a): p is NonNullable<typeof p> => !!p && a.findIndex(x => x?.name === p.name) === i)
          .map(p => <CatalogRow name={p.name} gear="POD" sub={`${p.podsText} · только крафт`} item={{ kind: 'P', pod: p }} />)}
      </Card>
      <Card title="Как читать расчёт">
        <Small>Предел массы: m = P·(a − b·R·M). P — мощность лазера × бонусы модулей, R — сопротивление камня, M — произведение множителей сопротивления лазера, модулей и гаджета. С активным модулем a = 5,41, b = 5,21; без него a = 5,18, b = 4,98 (калькулятор GrimHEX). Несколько лазеров по одному камню складываются.</Small>
        <Small>MOLE в 5.0: лазер работает, только пока игрок сидит в турели, поэтому в соло по камню работает один лазер.</Small>
        <Small>Крафт лазера: качество Sadaryx и Copper меняет мощность от −36% до +44% (для Helix II по CitadelSC; для остальных лазеров принято так же).</Small>
        <Small>Данные: GrimHEX, SC DataHub 4.10.3, SCUplift 5.0.0, Star Citizen Wiki 4.10.3, scminer.rocks, The Impound, Mining Material Finder. Цены игроки присылают в UEX — проверяйте в игре.</Small>
      </Card>
    </div>
  )
}
