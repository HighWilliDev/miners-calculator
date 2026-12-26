import { useState } from 'preact/hooks'
import { Catalog, METHOD, RARITY, type Ore } from '../logic/data'
import { matchSignature } from '../logic/mining'
import { encodeOres } from '../logic/oreCode'
import { oresOf, plans as plansOf, shipOf } from '../logic/state'
import { C, Small, Warn, hideKeyboard, rarityColor, useApp } from './components'
import { OreVerdict, useNarrow } from './ConfigScreen'
import { GearGlyph } from './gear'
import { SigTable } from './SigTable'

/**
 * Сигнатуры (scminer.rocks, патч 5.0). Сверху — поле «число со скана» с ответом прямо на экране.
 * Ниже — руды, выбранные в «Подборе», одной компактной таблицей; «Все руды» — общая таблица.
 */
export function SignatureScreen() {
  const { st } = useApp()
  const [showAll, setShowAll] = useState(false)
  const [input, setInput] = useState('')
  const value = input ? Number(input) : null
  const mine = oresOf(st).filter(o => o.signature != null)
  const all = showAll || !mine.length
  const narrow = useNarrow()
  return (
    <div class="screen" onTouchMove={hideKeyboard}>
      <div class="row" style={{ padding: '6px 0' }}>
        <div class="hud scan grow">
          <input inputMode="numeric" pattern="[0-9]*" enterKeyHint="done" placeholder="Сигнатура" value={input} autoComplete="off"
            onInput={e => { const v = (e.target as HTMLInputElement).value.replace(/\D/g, '').slice(0, 7); (e.target as HTMLInputElement).value = v; setInput(v) }}
            onKeyDown={e => { if (e.key === 'Enter') hideKeyboard() }} />
          {input && <button class="x" onClick={() => setInput('')}>✕</button>}
        </div>
        <button class={'toggle' + (all ? ' on' : '')} onClick={() => setShowAll(!showAll)}>Все руды</button>
      </div>
      {value != null && value > 0 && (
        <div class="hud lav" style={{ padding: 10, marginBottom: 6 }}>
          <div style={{ fontSize: 11, letterSpacing: 1.4, color: C.lav, fontWeight: 600 }}>СКАН {value}</div>
          <SignatureMatches v={value} />
        </div>
      )}
      {all ? <>
        {!mine.length && <Small color={Warn}>Руды для добычи не выбраны в «Подборе» — показаны все.</Small>}
        <SigMatrix />
      </> : <>
        <SigTable ores={mine} byOreColumns={narrow} />
        <div style={{ height: 6 }} />
        {mine.filter(o => o.signatureNote).map(o => <Small color={C.muted}>{`${o.name}: ${o.signatureNote}`}</Small>)}
        <Small color={C.muted}>Руды берутся из вкладки «Подбор». Сигнатура месторождения = сигнатура камня × число камней (scminer.rocks, патч 5.0). Пусто — столько камней в скоплении этой руды не бывает (cryon.rocks).</Small>
        <OverlayCode ids={st.selectedOres} />
      </>}
    </div>
  )
}

/** Все руды: та же таблица, руды — строки; руды с одинаковой базой — одной строкой. Сальваж — ниже. */
function SigMatrix() {
  const by = new Map<number, Ore[]>()
  for (const o of Catalog.ores) if (o.signature != null) by.set(o.signature, [...(by.get(o.signature) ?? []), o])
  const rows = [...by.entries()].sort((a, b) => a[0] - b[0]).map(([, os]) => (os.length === 1 ? os[0] : { ...os[0], name: os.map(o => o.name).join('/'), maxRocks: Math.max(...os.map(o => o.maxRocks)) }))
  return <>
    <SigTable ores={rows} byOreColumns={false} />
    <div style={{ height: 4 }} />
    <Small color={C.muted}>{'Сальваж: ' + Catalog.otherSignatures.map(([n, b]) => `${n} ${b}`).join(' · ')}</Small>
    <Small color={C.muted}>Сигнатуры — scminer.rocks (патч 5.0), размер скоплений — cryon.rocks: пустая клетка — столько камней не бывает. Обломки — Star Citizen Wiki.</Small>
  </>
}

const rocksWord = (n: number) => (n % 10 === 1 && n % 100 !== 11 ? 'камень' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'камня' : 'камней')

/** Что за руда по сигнатуре и может ли текущая конфигурация с текущим экипажем её добыть. */
export function SignatureMatches({ v }: { v: number }) {
  const { st } = useApp()
  const matches = matchSignature(v)
  const ship = shipOf(st)
  const plans = plansOf(st)
  return <>
    {!matches.length && <Small color={Warn}>Совпадений нет. Проверьте число: сигнатура = база × число камней.</Small>}
    {matches.map(m => {
      const c = m.ores[0] ? rarityColor(m.ores[0].rarity) : C.text
      return <div style={{ marginBottom: 4 }}>
        <div class="row" style={{ marginTop: 4 }}>
          <GearGlyph gear="ROCK" color={c} seed={m.base} />
          <span class="bold" style={{ fontSize: 15, color: c }}>{`${m.names.join(' / ')} — ${m.count} ${rocksWord(m.count)} (база ${m.base})`}</span>
        </div>
        {m.ores.map(o => <>
          <Small>{`${RARITY[o.rarity].title}, ${METHOD[o.method]}` + (st.selectedOres.includes(o.id) ? ' · есть в вашем списке' : '')}</Small>
          <OreVerdict ship={ship} plans={plans} o={o} />
        </>)}
        {m.ores.length > 1 && <Small color={C.muted}>Несколько руд с одной базой — уточните составом при сканировании камня.</Small>}
      </div>
    })}
    {matches.length > 1 && <Small color={Warn}>Несколько вариантов: число совпадает с разными рудами при разном числе камней.</Small>}
  </>
}

/** Код набора руд для оверлея на ПК: набирается в настройках оверлея, сигнатуры этих руд появятся поверх игры. */
function OverlayCode({ ids }: { ids: string[] }) {
  const code = encodeOres(ids)
  const [copied, setCopied] = useState('')
  return <>
    <div class="hud lav row" style={{ marginTop: 8, padding: '6px 10px', '--l': '8px' } as any}>
      <div class="grow">
        <div style={{ fontSize: 11, letterSpacing: 1.4, color: C.lav, fontWeight: 600 }}>КОД ДЛЯ ОВЕРЛЕЯ НА ПК</div>
        <div style={{ fontSize: 20, fontWeight: 700, letterSpacing: 2 }}>{code}</div>
      </div>
      <button class="tbtn" onClick={() => navigator.clipboard?.writeText(code).then(() => setCopied(code)).catch(() => {})}>{copied === code ? 'Скопировано' : 'Копировать'}</button>
    </div>
    <Small color={C.muted}>Введите код в настройках SC Miners Overlay на ПК — сигнатуры этих руд появятся поверх игры.</Small>
  </>
}
