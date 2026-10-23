import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type {
  AppFacet,
  Clipping,
  ClippingFilter,
  CollectionWithCount,
  MarpicSettings,
  TypeFacet
} from '../../../shared/types'
import { ClippingCell } from './ClippingCell'
import { ContextMenu, type ContextMenuState } from './ContextMenu'
import { PreviewModal } from './PreviewModal'
import { Sidebar, type SidebarSelection } from './Sidebar'
import { dayLabel } from './time'

function filterForSelection(selection: SidebarSelection): ClippingFilter {
  switch (selection.kind) {
    case 'favorites':
      return { favoritesOnly: true }
    case 'app':
      return { sourceApp: selection.app }
    case 'type':
      return { type: selection.type }
    case 'collection':
      return { collectionId: selection.id }
    default:
      return {}
  }
}

interface DayGroup {
  label: string
  items: { clipping: Clipping; index: number }[]
}

function groupByDay(clippings: Clipping[]): DayGroup[] {
  const groups: DayGroup[] = []
  let index = 0
  for (const clipping of clippings) {
    const label = dayLabel(clipping.createdAt)
    const last = groups[groups.length - 1]
    if (last && last.label === label) {
      last.items.push({ clipping, index })
    } else {
      groups.push({ label, items: [{ clipping, index }] })
    }
    index += 1
  }
  return groups
}

export default function App(): React.JSX.Element {
  const [settings, setSettings] = useState<MarpicSettings | null>(null)
  const [selection, setSelection] = useState<SidebarSelection>({ kind: 'history' })
  const [query, setQuery] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [clippings, setClippings] = useState<Clipping[]>([])
  const [apps, setApps] = useState<AppFacet[]>([])
  const [types, setTypes] = useState<TypeFacet[]>([])
  const [collections, setCollections] = useState<CollectionWithCount[]>([])
  const [selectedIndex, setSelectedIndex] = useState(0)
  const [menu, setMenu] = useState<ContextMenuState | null>(null)
  const [preview, setPreview] = useState<Clipping | null>(null)
  const [altHeld, setAltHeld] = useState(false)
  const [metaHeld, setMetaHeld] = useState(false)

  const searchRef = useRef<HTMLInputElement>(null)
  const stateRef = useRef({ clippings, selectedIndex, settings, selection, menu, preview })
  stateRef.current = { clippings, selectedIndex, settings, selection, menu, preview }

  const loadFacets = useCallback(async (): Promise<void> => {
    const [appList, typeList, collectionList] = await Promise.all([
      window.marpic.listApps(),
      window.marpic.listTypes(),
      window.marpic.listCollections()
    ])
    setApps(appList)
    setTypes(typeList)
    setCollections(collectionList)
  }, [])

  const loadClippings = useCallback(async (): Promise<void> => {
    const q = debouncedQuery.trim()
    const list = q
      ? await window.marpic.searchClippings(q)
      : await window.marpic.listClippingsFiltered(filterForSelection(selection))
    setClippings(list)
    setSelectedIndex((current) => Math.min(current, Math.max(0, list.length - 1)))
  }, [debouncedQuery, selection])

  // Initial load + live updates.
  useEffect(() => {
    window.marpic.getSettings().then(setSettings).catch(() => {})
    void loadFacets()
    const unsubscribe = window.marpic.onClippingsChanged(() => {
      void loadClippings()
      void loadFacets()
    })
    return unsubscribe
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    void loadClippings()
  }, [loadClippings])

  // Search debounce (200 ms, Pasta-style).
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query), 200)
    return () => clearTimeout(timer)
  }, [query])

  // Track Alt (reveal sensitive) and Cmd/Ctrl (shortcut badges).
  useEffect(() => {
    const onDown = (event: KeyboardEvent): void => {
      if (event.key === 'Alt') setAltHeld(true)
      if (event.key === 'Meta' || event.key === 'Control') setMetaHeld(true)
    }
    const onUp = (event: KeyboardEvent): void => {
      if (event.key === 'Alt') setAltHeld(false)
      if (event.key === 'Meta' || event.key === 'Control') setMetaHeld(false)
    }
    const onBlur = (): void => {
      setAltHeld(false)
      setMetaHeld(false)
    }
    window.addEventListener('keydown', onDown)
    window.addEventListener('keyup', onUp)
    window.addEventListener('blur', onBlur)
    return () => {
      window.removeEventListener('keydown', onDown)
      window.removeEventListener('keyup', onUp)
      window.removeEventListener('blur', onBlur)
    }
  }, [])

  const copyClipping = useCallback(async (clipping: Clipping, asPlainText = false): Promise<void> => {
    await window.marpic.copyClipping(clipping.id, asPlainText)
  }, [])

  const runDefaultAction = useCallback(
    async (clipping: Clipping): Promise<void> => {
      const action = stateRef.current.settings?.defaultAction ?? 'copy'
      // 'paste' and 'copyAndPaste' are stubs: paste-in-other-app needs synthetic
      // ⌘V (nut.js), which is out of scope — for now all actions copy.
      await copyClipping(clipping)
      void action
      if (!stateRef.current.settings?.pinned) {
        await window.marpic.hideHistory()
      }
    },
    [copyClipping]
  )

  // Keyboard navigation.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      const state = stateRef.current
      const meta = event.metaKey || event.ctrlKey
      const inInput = (event.target as HTMLElement | null)?.tagName === 'INPUT'

      if (state.menu || state.preview) return // overlays handle their own keys

      if (meta && event.key.toLowerCase() === 'f') {
        event.preventDefault()
        searchRef.current?.focus()
        return
      }

      if (meta && /^[1-9]$/.test(event.key)) {
        event.preventDefault()
        const target = state.clippings[Number(event.key) - 1]
        if (target) void copyClipping(target)
        return
      }

      if (inInput) {
        if (event.key === 'Escape') {
          setQuery('')
          searchRef.current?.blur()
        }
        return
      }

      const columns = Math.max(1, state.settings?.gridColumns ?? 3)
      const count = state.clippings.length

      switch (event.key) {
        case 'ArrowRight':
          event.preventDefault()
          setSelectedIndex((i) => Math.min(i + 1, count - 1))
          return
        case 'ArrowLeft':
          event.preventDefault()
          setSelectedIndex((i) => Math.max(i - 1, 0))
          return
        case 'ArrowDown':
          event.preventDefault()
          setSelectedIndex((i) => Math.min(i + columns, count - 1))
          return
        case 'ArrowUp':
          event.preventDefault()
          setSelectedIndex((i) => Math.max(i - columns, 0))
          return
        case 'Enter': {
          event.preventDefault()
          const target = state.clippings[state.selectedIndex]
          if (target) void runDefaultAction(target)
          return
        }
        case ' ': {
          event.preventDefault()
          const target = state.clippings[state.selectedIndex]
          if (target) setPreview(target)
          return
        }
        case 'Escape':
          event.preventDefault()
          if (query) setQuery('')
          else void window.marpic.hideHistory()
          return
        case 'Backspace':
          if (meta) {
            event.preventDefault()
            const target = state.clippings[state.selectedIndex]
            if (target) void window.marpic.deleteClipping(target.id)
          }
          return
        default:
          break
      }

      if (meta && event.key.toLowerCase() === 'l') {
        event.preventDefault()
        const target = state.clippings[state.selectedIndex]
        if (target) void window.marpic.toggleFavorite(target.id)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [copyClipping, query, runDefaultAction])

  const groups = useMemo(() => groupByDay(clippings), [clippings])
  const columns = Math.max(1, settings?.gridColumns ?? 3)

  const togglePinned = (): void => {
    if (!settings) return
    const next = !settings.pinned
    setSettings({ ...settings, pinned: next })
    void window.marpic.setSetting('pinned', next)
  }

  return (
    <div className="app">
      <Sidebar
        selection={selection}
        apps={apps}
        types={types}
        collections={collections}
        onSelect={(next) => {
          setSelection(next)
          setQuery('')
          setSelectedIndex(0)
        }}
        onCreateCollection={(name) => {
          void window.marpic.createCollection(name).then(loadFacets)
        }}
        onRenameCollection={(id, name) => {
          void window.marpic.renameCollection(id, name).then(loadFacets)
        }}
        onDeleteCollection={(id) => {
          void window.marpic.deleteCollection(id).then(loadFacets)
          if (selection.kind === 'collection' && selection.id === id) {
            setSelection({ kind: 'history' })
          }
        }}
      />
      <main className="main">
        <div className="toolbar">
          <input
            ref={searchRef}
            className="search"
            type="search"
            placeholder="Search clippings…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <button
            className={`pin-button${settings?.pinned ? ' pin-button-on' : ''}`}
            title={settings?.pinned ? 'Unpin window' : 'Pin window (keep visible)'}
            onClick={togglePinned}
          >
            📌
          </button>
        </div>
        <div className="grid-scroll">
          {clippings.length === 0 ? (
            <div className="empty-state">
              <div className="empty-title">To get started just start copying things</div>
              <div className="empty-subtitle">
                Everything you copy shows up here and is searchable. Press ⌘⌥V (Ctrl+Alt+V)
                anywhere to open Marpic.
              </div>
            </div>
          ) : (
            groups.map((group) => (
              <section key={group.label} className="day-group">
                <div className="day-header">{group.label}</div>
                <div
                  className="grid"
                  style={{ gridTemplateColumns: `repeat(${columns}, 1fr)` }}
                >
                  {group.items.map(({ clipping, index }) => (
                    <ClippingCell
                      key={clipping.id}
                      clipping={clipping}
                      selected={index === selectedIndex}
                      revealSensitive={altHeld}
                      shortcutBadge={metaHeld && index < 9 ? index + 1 : null}
                      onSelect={() => setSelectedIndex(index)}
                      onActivate={() => void runDefaultAction(clipping)}
                      onToggleFavorite={() => void window.marpic.toggleFavorite(clipping.id)}
                      onContextMenu={(x, y) => setMenu({ x, y, clipping })}
                    />
                  ))}
                </div>
              </section>
            ))
          )}
        </div>
      </main>

      {menu && (
        <ContextMenu
          state={menu}
          collections={collections}
          onClose={() => setMenu(null)}
          onCopy={(asPlainText) => void copyClipping(menu.clipping, asPlainText)}
          onPaste={() => void copyClipping(menu.clipping)}
          onToggleFavorite={() => void window.marpic.toggleFavorite(menu.clipping.id)}
          onAssign={(collectionId) =>
            void window.marpic.assignToCollection(menu.clipping.id, collectionId)
          }
          onDelete={() => void window.marpic.deleteClipping(menu.clipping.id)}
        />
      )}

      {preview && <PreviewModal clipping={preview} onClose={() => setPreview(null)} />}

      <div className="version-badge">v{__APP_VERSION__}</div>
    </div>
  )
}
