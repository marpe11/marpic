import { useEffect, useState } from 'react'
import type { WindowInfo } from '../../../shared/types'

type LoadState = 'loading' | 'ready' | 'empty'

// Window Shot picker: grid of open windows; clicking one captures it at full
// resolution and hands it to the overlay editor.
export default function App(): React.JSX.Element {
  const [windows, setWindows] = useState<WindowInfo[]>([])
  const [state, setState] = useState<LoadState>('loading')
  const [picking, setPicking] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    window.marpic
      .listWindows()
      .then((list) => {
        if (cancelled) return
        setWindows(list)
        setState(list.length > 0 ? 'ready' : 'empty')
      })
      .catch((error: unknown) => {
        console.error('[winshot] list failed:', error)
        if (!cancelled) setState('empty')
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        void window.marpic?.closeWindowShot()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const pick = (id: string): void => {
    if (picking) return
    setPicking(id)
    window.marpic
      .pickWindow(id)
      .catch((error: unknown) => console.error('[winshot] pick failed:', error))
  }

  return (
    <div className="winshot-root">
      <header className="winshot-header">
        <span>Capture Window</span>
        <kbd>Esc</kbd>
      </header>
      {state === 'loading' && <div className="winshot-status">Loading windows…</div>}
      {state === 'empty' && <div className="winshot-status">No capturable windows found.</div>}
      {state === 'ready' && (
        <div className="winshot-grid">
          {windows.map((win) => (
            <button
              key={win.id}
              type="button"
              className={`winshot-cell${picking === win.id ? ' picking' : ''}`}
              onClick={() => pick(win.id)}
            >
              <img src={win.thumbnailDataUrl} alt={win.name} draggable={false} />
              <div className="winshot-label">
                {win.appIconDataUrl && <img src={win.appIconDataUrl} alt="" draggable={false} />}
                <span>{win.name}</span>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
