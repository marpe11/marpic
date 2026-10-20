import { useEffect, useState } from 'react'
import type { Clipping } from '../../../shared/types'

const SIDEBAR_SECTIONS: { title: string; items: string[] }[] = [
  { title: '', items: ['History', 'Favorites'] },
  { title: 'Apps', items: [] },
  { title: 'Types', items: [] },
  { title: 'Collections', items: [] }
]

export default function App(): React.JSX.Element {
  const [clippings, setClippings] = useState<Clipping[]>([])
  const [query, setQuery] = useState('')

  useEffect(() => {
    if (window.marpic) {
      window.marpic
        .listClippings()
        .then(setClippings)
        .catch((error: unknown) => console.error('listClippings failed:', error))
    }
  }, [])

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="sidebar-title">Marpic</div>
        {SIDEBAR_SECTIONS.map((section) => (
          <div key={section.title || 'main'} className="sidebar-section">
            {section.title && <div className="sidebar-heading">{section.title}</div>}
            {section.items.map((item) => (
              <button key={item} className="sidebar-item">
                {item}
              </button>
            ))}
            {section.title && section.items.length === 0 && (
              <div className="sidebar-empty">None yet</div>
            )}
          </div>
        ))}
      </aside>
      <main className="main">
        <div className="toolbar">
          <input
            className="search"
            type="search"
            placeholder="Search clippings…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <div className="grid">
          {clippings.length === 0 ? (
            <div className="empty-state">
              <div className="empty-title">Copy something to get started</div>
              <div className="empty-subtitle">
                Everything you copy will show up here. Press Ctrl+Alt+V (⌘⌥V) anywhere to open
                Marpic.
              </div>
            </div>
          ) : (
            clippings.map((clipping) => (
              <div key={clipping.id} className="grid-item">
                {clipping.content.slice(0, 140)}
              </div>
            ))
          )}
        </div>
      </main>
    </div>
  )
}
