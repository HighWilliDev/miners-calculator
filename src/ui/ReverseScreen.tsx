import { useEffect, useRef, useState } from 'preact/hooks'
import { Catalog, activeLasers, fmt1, money, type Gadget, type Ore } from '../logic/data'
import { instabMult, maxMassTons, minMassTons, type LaserSetup, type Option, type ReverseResult } from '../logic/mining'
import { plans as plansOf, shipOf } from '../logic/state'
import type { ReverseRequest } from '../worker'
import { Bad, C, Card, CrewSelector, Good, Picker, Small, Warn, hideKeyboard, useApp } from './components'
import { GearChip, moduleGear } from './gear'

const num = (s: string) => { const v = parseFloat(s.replace(',', '.').trim()); return Number.isFinite(v) ? v : null }

let worker: Worker | null = null
let seq = 0

/** Обратный режим: найден камень — какой корабль и сборка его расколют. */
export function ReverseScreen() {
  const { st, set } = useApp()
  const mass = num(st.revMass)
  const resistPct = num(st.revResist)
  const resist = resistPct == null ? null : resistPct / 100
  const instabN = num(st.revInstab)
  const instab = instabN == null ? null : Math.round(instabN)
  const [results, setResults] = useState<ReverseResult[] | null>(null)
  useEffect(() => {
    if (mass == null || resist == null || mass <= 0) { setResults([]); return }
    setResults(null)
    const id = ++seq
    // Небольшая пауза: пока вводятся цифры, расчёт не запускается на каждую
    const t = setTimeout(() => {
      worker ??= new Worker(new URL('../worker.ts', import.meta.url), { type: 'module' })
      worker.onmessage = (e: MessageEvent<{ id: number; results: ReverseResult[] }>) => { if (e.data.id === seq) setResults(e.data.results) }
      worker.postMessage({ id, mass, resist, instab, crew: st.crew, craft: st.allowCraft, safety: st.safety } satisfies ReverseRequest)
    }, 250)
    return () => clearTimeout(t)
  }, [mass, resist, instab, st.crew, st.allowCraft, st.safety])

  const shipOres = Catalog.ores.filter(o => o.method === 'SHIP')
  const second = useRef<HTMLInputElement>(null), third = useRef<HTMLInputElement>(null)
  const field = (label: string, value: string, key: 'revMass' | 'revResist' | 'revInstab', next: (() => void) | null, ref?: any) => (
    <label class="field">
      <label>{label}</label>
      <input ref={ref} inputMode="decimal" enterKeyHint={next ? 'next' : 'done'} value={value} autoComplete="off"
        onInput={e => set({ [key]: (e.target as HTMLInputElement).value } as any)}
        onKeyDown={e => { if (e.key === 'Enter') next ? next() : hideKeyboard() }} />
    </label>
  )
  return (
    <div class="screen" onTouchMove={hideKeyboard}>
      <Card title="Параметры камня со скана">
        {/* «Далее» переводит к следующему полю, на последнем «Готово» убирает клавиатуру */}
        <div class="row">
          {field('Масса, т', st.revMass, 'revMass', () => second.current?.focus())}
          {field('Сопротивление, %', st.revResist, 'revResist', () => third.current?.focus(), second)}
          {field('Нестабильность', st.revInstab, 'revInstab', null, third)}
        </div>
        <div class="row" style={{ marginTop: 6, flexWrap: 'wrap' }}>
          <Picker<Ore | null> label="Руда: " items={[null, ...shipOres]} selected={shipOres.find(o => o.id === st.revOre) ?? null} title={o => o?.name ?? 'не важно'}
            onPick={o => { hideKeyboard(); set(o ? { revOre: o.id, revResist: String(Math.round(o.rockResist * 100)), revInstab: String(o.rockInstab) } : { revOre: '' }) }} />
          <Small>выбор руды подставит значения по умолчанию</Small>
        </div>
        <div style={{ marginTop: 6 }}><CrewSelector /></div>
        <Small>{`Для MOLE по камню работают ${activeLasers(Catalog.ship('mole'), st.crew)} лазера; для Prospector, Golem и Hyūn при экипаже больше 1 считается группа кораблей.`}</Small>
      </Card>
      <CurrentConfigCheck mass={mass} resist={resist} instab={instab} />
      {results == null ? <div class="small" style={{ textAlign: 'center', padding: 16 }}>Считаю…</div> : results.map(r => <ReverseCard r={r} mass={mass ?? 0} />)}
    </div>
  )
}

function CurrentConfigCheck({ mass, resist, instab }: { mass: number | null; resist: number | null; instab: number | null }) {
  const { st } = useApp()
  const ship = shipOf(st)
  if (ship.gemsOnly || mass == null || resist == null) return null
  const plans = plansOf(st)
  const k = activeLasers(ship, st.crew)
  const gadgets: (Gadget | null)[] = [null, ...['boremax', 'sabir', 'optimax'].map(Catalog.gadget)]
  const groups: [string, LaserSetup[]][] = k > 1 ? [[`Активные турели (${k})`, plans.filter(p => p.active).map(p => p.setup)]]
    : plans.map(p => [ship.turrets > 1 ? `Турель ${p.index + 1} (${Catalog.laser(p.setup.laserId).name})` : Catalog.laser(p.setup.laserId).name, [p.setup]])
  const minM = Math.min(...plans.filter(p => p.active).map(p => minMassTons(p.setup)))
  return (
    <Card title={`Текущая конфигурация: ${ship.name}`}>
      {groups.map(([name, setups]) => {
        const idx = gadgets.findIndex(g => maxMassTons(setups, resist, g, true, st.safety) >= mass)
        const g = idx >= 0 ? gadgets[idx] : null
        const lim0 = maxMassTons(setups, resist, null, true, st.safety)
        const inst = instab == null ? null : instab * instabMult(setups[0], g)
        const text = (idx < 0 ? `✗ не расколет (предел ${fmt1(lim0)} т, с Sabir ${fmt1(maxMassTons(setups, resist, Catalog.gadget('sabir'), true, st.safety))} т)`
          : g == null ? `✓ расколет без гаджета (предел ${fmt1(lim0)} т)`
          : `✓ расколет с гаджетом ${g.name} (предел ${fmt1(maxMassTons(setups, resist, g, true, st.safety))} т)`) +
          (inst != null && inst > 700 ? ` ⚠ высокая нестабильность ≈ ${Math.round(inst)}` : '')
        return <Small color={idx < 0 ? Bad : C.text}>{`${name}: ${text}`}</Small>
      })}
      {Number.isFinite(minM) && mass < minM && <Small color={Warn}>{`⚠ Камень легче ≈ ${fmt1(minM)} т: риск перегрева даже на минимальной мощности.`}</Small>}
    </Card>
  )
}

function ReverseCard({ r, mass }: { r: ReverseResult; mass: number }) {
  const ok = r.cheapest != null
  return (
    <Card title={`${ok ? '✓' : '✗'} ${r.ship.name} — ${r.party}`}>
      {r.reason && <Small color={Bad}>{r.reason}</Small>}
      {r.cheapest && <><div class="bold" style={{ fontSize: 12, color: Good }}>Самая дешёвая подходящая сборка</div><OptionLine o={r.cheapest} /></>}
      {r.best && <>
        <div class="bold" style={{ fontSize: 12, color: C.lav }}>Максимальный предел</div>
        <OptionLine o={r.best} />
        {mass > 0 && <Small>{`Запас по массе: ${Math.round((r.best.limitTons / mass - 1) * 100)}%`}</Small>}
      </>}
    </Card>
  )
}

function OptionLine({ o }: { o: Option }) {
  const { info } = useApp()
  const laser = Catalog.laser(o.setup.laserId)
  return <>
    <div class="wrap">
      <GearChip text={(o.lasers > 1 ? `${o.lasers} × ` : '') + laser.name} gear="LASER" onClick={() => info({ kind: 'L', laser })} />
      {o.setup.moduleIds.map(Catalog.module).map(m => <GearChip text={m.name + (m.active ? ' ⚡' : '')} gear={moduleGear(m)} onClick={() => info({ kind: 'M', module: m })} />)}
      {o.gadget && <GearChip text={o.gadget.name} gear="GADGET" onClick={() => info({ kind: 'G', gadget: Catalog.gadget(o.gadget!.id) })} />}
    </div>
    <Small>{`Предел ${fmt1(o.limitTons)} т · стоимость ${money(o.price)} aUEC` + (o.instabEff != null ? ` · нестабильность ≈ ${Math.round(o.instabEff)}` : '') + ` · мин. масса ≈ ${fmt1(o.minMassTons)} т`}</Small>
  </>
}
