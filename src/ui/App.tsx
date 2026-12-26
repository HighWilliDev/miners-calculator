import { useEffect, useRef, useState } from 'preact/hooks'
import { load, save, type AppState } from '../logic/state'
import { AppCtx, C, Dialog, ItemInfoDialog, Small, hideKeyboard, type Item } from './components'
import { ConfigScreen } from './ConfigScreen'
import { CatalogScreen, LocationsScreen } from './OtherScreens'
import { ReverseScreen } from './ReverseScreen'
import { SignatureScreen } from './SignatureScreen'

declare const __APP_VERSION__: string
const tabs = ['Подбор', 'Сигнатуры', 'Камень', 'Локации', 'Справочник']

export function App() {
  const [st, setSt] = useState<AppState>(load)
  const [item, setItem] = useState<Item | null>(null)
  const [version, setVersion] = useState(false)
  const taps = useRef<number[]>([])
  const set = (p: Partial<AppState> | ((s: AppState) => Partial<AppState>)) => setSt(s => ({ ...s, ...(typeof p === 'function' ? p(s) : p) }))
  useEffect(() => save(st), [st])
  useKeepScreenOn(st.keepScreenOn)

  const onTab = (i: number) => {
    hideKeyboard()
    set({ tab: i })
    // Три быстрых нажатия на «Справочник» — окно с номером версии
    if (tabs[i] === 'Справочник') {
      const now = Date.now()
      taps.current = [...taps.current, now].filter(t => now - t < 1500)
      if (taps.current.length >= 3) { taps.current = []; setVersion(true) }
    } else taps.current = []
  }
  return (
    <AppCtx.Provider value={{ st, set, info: setItem }}>
      <nav class="tabs">{tabs.map((t, i) => <button class={'tab' + (st.tab === i ? ' sel' : '')} onClick={e => { onTab(i); (e.currentTarget as HTMLElement).scrollIntoView({ inline: 'nearest', block: 'nearest' }) }}>{t}</button>)}</nav>
      {st.tab === 0 ? <ConfigScreen /> : st.tab === 1 ? <SignatureScreen /> : st.tab === 2 ? <ReverseScreen /> : st.tab === 3 ? <LocationsScreen /> : <CatalogScreen />}
      {item && <ItemInfoDialog item={item} onClose={() => setItem(null)} />}
      {version && (
        <Dialog title="SC Miners Calculator" onClose={() => setVersion(false)}>
          <div style={{ fontSize: 16, fontWeight: 600, color: C.glow }}>Версия {__APP_VERSION__} (iPhone)</div>
          <div style={{ height: 6 }} />
          <Small>Данные: Star Citizen Alpha 5.0</Small>
          <Small>github.com/HiWilli/MinersCalculator</Small>
        </Dialog>
      )}
    </AppCtx.Provider>
  )
}

/** Экран не гаснет, пока приложение открыто (Screen Wake Lock, iOS 16.4+). Блокировка снимается системой при сворачивании — берём заново. */
function useKeepScreenOn(on: boolean) {
  useEffect(() => {
    if (!on || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | null = null
    let alive = true
    const take = () => { if (document.visibilityState === 'visible') navigator.wakeLock.request('screen').then(l => { if (alive) lock = l; else l.release() }).catch(() => {}) }
    take()
    document.addEventListener('visibilitychange', take)
    return () => { alive = false; document.removeEventListener('visibilitychange', take); lock?.release().catch(() => {}) }
  }, [on])
}
