// Обратный подбор в фоне — интерфейс не подвисает (на Android это Dispatchers.Default).
import { reverse } from './logic/mining'

export interface ReverseRequest { id: number; mass: number; resist: number; instab: number | null; crew: number; craft: boolean; safety: boolean }

self.onmessage = (e: MessageEvent<ReverseRequest>) => {
  const q = e.data
  const results = reverse(q.mass, q.resist, q.instab, q.crew, q.craft, q.safety)
  ;(self as unknown as Worker).postMessage({ id: q.id, results })
}
