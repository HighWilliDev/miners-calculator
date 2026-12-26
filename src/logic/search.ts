// Поиск руды по английскому названию (Iron), русскому (Железо) и транскрипции (Айрон) — перенос OreSearch.kt.
// Опечатки и разные написания (Quantanium, Квантаниум) ловятся сравнением «скелета» из согласных.
import type { Ore } from './data'

/** Первое значение — русское название для списка; дальше варианты транскрипции. */
const aliases: Record<string, string[]> = {
  quantainium: ['Квантаниум', 'Квантайниум', 'Квонтейниум', 'Кванта'],
  stileron: ['Стилерон', 'Стайлерон'],
  savrilium: ['Саврилиум', 'Саврилий'],
  riccite: ['Риккит', 'Рикцит', 'Риксайт', 'Рикит'],
  lindinium: ['Линдиниум', 'Линдиний'],
  ouratite: ['Уратит', 'Оуратит', 'Ауратит'],
  gold: ['Золото', 'Голд'],
  bexalite: ['Бексалит', 'Бексалайт'],
  taranite: ['Таранит', 'Таранайт'],
  borase: ['Бораз', 'Бораза', 'Борас', 'Борейз'],
  beryl: ['Берилл', 'Берил', 'Бэрил'],
  agricium: ['Агрициум', 'Агрикиум', 'Агрисиум', 'Агрикум'],
  tungsten: ['Вольфрам', 'Тангстен', 'Тунгстен'],
  laranite: ['Ларанит', 'Ларанайт'],
  titanium: ['Титан', 'Титаниум', 'Тайтаниум'],
  torite: ['Торит', 'Торайт'],
  aslarite: ['Асларит', 'Асларайт'],
  ice: ['Лёд', 'Айс', 'Вода'],
  hephaestanite: ['Гефестанит', 'Хефестанит', 'Хефестанайт', 'Гефестит'],
  quartz: ['Кварц', 'Кворц'],
  tin: ['Олово', 'Тин'],
  copper: ['Медь', 'Коппер', 'Копер'],
  aluminum: ['Алюминий', 'Алюминиум', 'Элюминум', 'Алюминум'],
  corundum: ['Корунд', 'Корундум'],
  iron: ['Железо', 'Айрон', 'Айрн'],
  silicon: ['Кремний', 'Силикон'],
  feynmaline: ['Фейнмалин', 'Фейнмалайн', 'Файнмалин'],
  beradom: ['Берадом'],
  glacosite: ['Глакосит', 'Глейкосайт', 'Глакозит'],
  hadanite: ['Хаданит', 'Хаданайт', 'Гаданит'],
  aphorite: ['Афорит', 'Афорайт'],
  dolivine: ['Доливин', 'Доливайн'],
  carinite: ['Каринит', 'Каринайт'],
  janalite: ['Джаналит', 'Жаналит', 'Джаналайт'],
  sadaryx: ['Садарикс', 'Садэрикс', 'Садарис'],
  jaclium: ['Жаклиум', 'Джаклиум', 'Яклиум'],
  saldynium: ['Салдиниум', 'Салдайниум', 'Сальдиниум'],
}

export const ruName = (o: Ore): string | null => aliases[o.id]?.[0] ?? null

const norm = (s: string) => s.toLowerCase().replace(/ё/g, 'е').replace(/[^\p{L}\p{N}]/gu, '')

const cyr: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ж: 'zh', з: 'z', и: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p',
  р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sch', ъ: '', ы: 'i', ь: '', э: 'e', ю: 'yu', я: 'ya',
}

export function skeleton(s: string): string {
  const lat = [...s].map(c => cyr[c] ?? c).join('')
    .replace(/qu/g, 'kv').replace(/q/g, 'k').replace(/ph/g, 'f').replace(/x/g, 'ks')
    .replace(/c/g, 'k').replace(/w/g, 'v').replace(/j/g, 'dzh').replace(/y/g, 'i')
  const cons = [...lat].filter(c => !'aeiou'.includes(c))
  return cons.filter((c, i) => i === 0 || c !== cons[i - 1]).join('')
}

export function oreMatches(o: Ore, query: string): boolean {
  const q = norm(query)
  if (!q) return true
  const names = [o.name, o.id, ...(aliases[o.id] ?? [])]
  if (names.some(n => norm(n).includes(q))) return true
  const sq = skeleton(q)
  return q.length >= 4 && sq.length >= 3 && names.some(n => skeleton(norm(n)).startsWith(sq))
}
