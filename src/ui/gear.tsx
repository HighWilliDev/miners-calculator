// Подложки «по сути предмета» — силуэт, по которому угадывается вещь (как в Android-версии, Gear.kt):
// ROCK — гранёный обломок, LASER — корпус с сужением к излучателю, MODULE — микросхема с выводами,
// GADGET — переносное устройство с ручкой, POD — капсула-контейнер с бандажами.
import type { ComponentChildren } from 'preact'
import { useLayoutEffect, useRef, useState } from 'preact/hooks'
import type { Module } from '../logic/data'

export type Gear = 'ROCK' | 'LASER' | 'MODULE' | 'ACTIVE' | 'EMPTY' | 'GADGET' | 'POD'
export const gearTint: Record<Gear, string> = {
  ROCK: '#B9C8DC', LASER: '#5AB4F0', MODULE: '#AFA3D6', ACTIVE: '#F0A98C', EMPTY: '#B9C8DC', GADGET: '#6FD6B5', POD: '#6FD6B5',
}
export const moduleGear = (m: Module): Gear => (m.active ? 'ACTIVE' : 'MODULE')

export const hash = (s: string) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return h }
function rng(seed: number) {
  let a = seed >>> 0
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}
const isChip = (g: Gear) => g === 'MODULE' || g === 'ACTIVE' || g === 'EMPTY'

/** Контур и детали силуэта в пикселях для заданного размера. */
function shape(gear: Gear, w: number, h: number, seed: number, color: string) {
  const u = 1
  const hh = gear === 'GADGET' ? 5 * u : 0
  const pin = isChip(gear) ? 2.5 * u : 0
  const P = (pts: [number, number][]) => 'M' + pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join('L') + 'Z'
  const cut = (l: number, t: number, r: number, b: number, c: number) => P([[l + c, t], [r - c, t], [r, t + c], [r, b - c], [r - c, b], [l + c, b], [l, b - c], [l, t + c]])
  const line = (x1: number, y1: number, x2: number, y2: number, c: string, sw = 1.1, op = 0.55) =>
    <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={c} stroke-width={sw} stroke-opacity={op} />
  let body = ''
  const decor: preact.JSX.Element[] = []
  if (gear === 'ROCK') {
    const r = rng(seed); const j = (a: number) => r() * a
    const e = h * 0.42
    const n = Math.max(1, Math.min(6, Math.floor((w - 2 * e) / (h * 1.3))))
    const pts: [number, number][] = [[0, h * (0.38 + j(0.2))], [e * 0.3, h * (0.08 + j(0.12))], [e + j(e * 0.4), 0]]
    for (let i = 1; i <= n; i++) pts.push([e + ((w - 2 * e) * i) / (n + 1) + j(h * 0.25), i % 2 === 1 ? h * (0.08 + j(0.12)) : j(h * 0.04)])
    pts.push([w - e * 0.9, j(h * 0.06)], [w - e * 0.2, h * (0.12 + j(0.14))], [w, h * (0.45 + j(0.18))], [w - e * 0.35, h * (0.86 + j(0.1))], [w - e - j(e * 0.4), h])
    for (let i = n; i >= 1; i--) pts.push([e + ((w - 2 * e) * i) / (n + 1) - j(h * 0.25), h - (i % 2 === 0 ? h * (0.08 + j(0.12)) : j(h * 0.04))])
    pts.push([e * 0.75, h - j(h * 0.05)], [e * 0.12, h * (0.74 + j(0.12))])
    body = P(pts)
    decor.push(line(h * 0.42, h * 0.05, h * 0.62, h * 0.5, color, 1.1, 0.3), line(h * 0.62, h * 0.5, h * 0.36, h * 0.92, color, 1.1, 0.3))
  } else if (gear === 'LASER') {
    const t = h * 0.22
    body = P([[0, t], [h * 0.14, 0], [w - h * 0.75, 0], [w - h * 0.42, t], [w, t], [w, h - t], [w - h * 0.42, h - t], [w - h * 0.75, h], [h * 0.14, h], [0, h - t]])
    for (const x of [0.42, 0.62]) decor.push(line(h * x, h * 0.26, h * x, h * 0.74, color))
    decor.push(line(w - u, h * 0.26, w - u, h * 0.74, '#9FD6FF', 2, 1))
  } else if (isChip(gear)) {
    body = cut(0, pin, w, h - pin, 4 * u)
    for (let x = 8 * u; x < w - 7 * u; x += 7 * u) {
      const op = gear === 'EMPTY' ? 0.35 : 0.85
      decor.push(line(x, 0, x, pin, color, 1.4, op), line(x, h - pin, x, h, color, 1.4, op))
    }
  } else if (gear === 'GADGET') {
    body = cut(0, hh, w, h, 3 * u)
    const half = Math.min(11 * u, w * 0.3), cx = w / 2
    decor.push(<path d={`M${cx - half},${hh}L${cx - half + 2.5},${u}L${cx + half - 2.5},${u}L${cx + half},${hh}`} fill="none" stroke={color} stroke-width={1.6} stroke-opacity={0.95} />)
    for (const x of [3.5 * u, w - 3.5 * u]) decor.push(line(x, hh + 3.5 * u, x, h - 3.5 * u, color))
  } else {
    const r = h / 2
    body = `M${r},0H${w - r}A${r},${r} 0 0 1 ${w - r},${h}H${r}A${r},${r} 0 0 1 ${r},0Z`
    for (const x of [h * 0.55, w - h * 0.55]) decor.push(line(x, u, x, h - u, color))
  }
  return { body, decor }
}

function GearSvg({ gear, color, seed, w, h, fill = 0.26 }: { gear: Gear; color: string; seed: number; w: number; h: number; fill?: number }) {
  if (w <= 0 || h <= 0) return null
  const { body, decor } = shape(gear, w, h, seed, color)
  const empty = gear === 'EMPTY'
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
      <path d={body} fill={empty ? 'none' : color} fill-opacity={fill} stroke={color} stroke-opacity={empty ? 0.5 : 0.95} stroke-width={1.2}
        stroke-dasharray={empty ? '4 3' : undefined} />
      {decor}
    </svg>
  )
}

/** Плашка-предмет: силуэт вместо прямоугольного тега. */
export function GearChip({ text, gear, color, seed, onClick }: { text: ComponentChildren; gear: Gear; color?: string; seed?: number; onClick?: () => void }) {
  const ref = useRef<HTMLElement>(null)
  const [size, setSize] = useState([0, 0])
  useLayoutEffect(() => {
    const el = ref.current!
    const upd = () => setSize([el.offsetWidth, el.offsetHeight])
    upd()
    const ro = new ResizeObserver(upd)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const c = color ?? gearTint[gear]
  const [s, e] = gear === 'ROCK' ? [11, 11] : gear === 'LASER' ? [14, 17] : gear === 'POD' ? [15, 15] : [9, 9]
  const top = gear === 'GADGET' ? 7 : gear === 'ROCK' ? 4 : isChip(gear) ? 5 : 3
  const bottom = gear === 'ROCK' ? 4 : isChip(gear) ? 5 : 3
  const Tag = onClick ? 'button' : 'span'
  return (
    <Tag ref={ref as any} class="chip" style={{ padding: `${top}px ${e}px ${bottom}px ${s}px`, color: gear === 'EMPTY' ? '#B9C8DC' : '#fff' }} onClick={onClick}>
      <GearSvg gear={gear} color={c} seed={seed ?? hash(String(text))} w={size[0]} h={size[1]} />
      <span>{text}</span>
    </Tag>
  )
}

/** Маленький значок-силуэт перед названием. */
export function GearGlyph({ gear, color, seed = 7 }: { gear: Gear; color?: string; seed?: number }) {
  const tall = gear === 'GADGET' || isChip(gear)
  return <span class="glyph"><GearSvg gear={gear} color={color ?? gearTint[gear]} seed={seed} w={26} h={tall ? 17 : 13} fill={0.35} /></span>
}
