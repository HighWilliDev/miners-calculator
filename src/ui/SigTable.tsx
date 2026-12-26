import type { Ore } from '../logic/data'
import { rarityColor } from './components'

/**
 * Компактная таблица сигнатур «руда × число камней». Первый столбец закреплён при прокрутке вбок,
 * ширина столбцов — по содержимому, поэтому разряды не обрезаются при любом размере шрифта.
 * byOreColumns = true (портрет): руды — столбцы, 1–10 камней — строки.
 */
export function SigTable({ ores, byOreColumns, maxCounts = 10 }: { ores: Ore[]; byOreColumns: boolean; maxCounts?: number }) {
  if (!ores.length) return null
  // столбцов не больше, чем бывает камней: только Quantainium — только 1× и 2×
  const counts = Math.min(maxCounts, Math.max(...ores.map(o => o.maxRocks)))
  const cell = (o: Ore, n: number) => (n <= o.maxRocks ? o.signature! * n : '')
  const ns = Array.from({ length: counts }, (_, i) => i + 1)
  const name = (o: Ore) => <span style={{ color: rarityColor(o.rarity), fontWeight: 700, fontSize: 13 }}>{o.name}</span>
  return (
    <div class="tscroll">
      {byOreColumns ? (
        <table class="grid full">
          <thead><tr><th class="stick" />{ores.map(o => <th>{name(o)}</th>)}</tr></thead>
          <tbody>
            {ns.map(n => (
              <tr class={n % 2 ? 'z' : ''}>
                <td class="stick" style={{ color: '#5AB4F0', fontSize: 12 }}>{n}×</td>
                {ores.map(o => <td style={{ fontSize: 15 }}>{cell(o, n)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <table class="grid full">
          <thead><tr><th class="stick" />{ns.map(n => <th>{n}×</th>)}</tr></thead>
          <tbody>
            {ores.map((o, i) => (
              <tr class={i % 2 ? '' : 'z'}>
                <td class="stick" style={{ maxWidth: 130, overflow: 'hidden', textOverflow: 'ellipsis' }}>{name(o)}</td>
                {ns.map(n => <td>{cell(o, n)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}
