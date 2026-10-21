import { useState } from 'react'
import type {
  AppFacet,
  ClippingType,
  CollectionWithCount,
  TypeFacet
} from '../../../shared/types'

export type SidebarSelection =
  | { kind: 'history' }
  | { kind: 'favorites' }
  | { kind: 'app'; app: string }
  | { kind: 'type'; type: ClippingType | 'sensitive' }
  | { kind: 'collection'; id: number }

interface SidebarProps {
  selection: SidebarSelection
  apps: AppFacet[]
  types: TypeFacet[]
  collections: CollectionWithCount[]
  onSelect: (selection: SidebarSelection) => void
  onCreateCollection: (name: string) => void
  onRenameCollection: (id: number, name: string) => void
  onDeleteCollection: (id: number) => void
}

const TYPE_ICONS: Record<string, string> = {
  text: 'T',
  url: '🔗',
  email: '✉',
  color: '●',
  image: '🖼',
  screenshot: '📸',
  file: '📄',
  sensitive: '🔒'
}

const TYPE_LABELS: Record<string, string> = {
  text: 'Text',
  url: 'URLs',
  email: 'Emails',
  color: 'Colors',
  image: 'Images',
  screenshot: 'Screenshots',
  file: 'Files',
  sensitive: 'Sensitive'
}

function isSame(a: SidebarSelection, b: SidebarSelection): boolean {
  if (a.kind !== b.kind) return false
  if (a.kind === 'app' && b.kind === 'app') return a.app === b.app
  if (a.kind === 'type' && b.kind === 'type') return a.type === b.type
  if (a.kind === 'collection' && b.kind === 'collection') return a.id === b.id
  return true
}

export function Sidebar(props: SidebarProps): React.JSX.Element {
  const { selection, apps, types, collections } = props
  const [creating, setCreating] = useState(false)
  const [newName, setNewName] = useState('')
  const [renamingId, setRenamingId] = useState<number | null>(null)
  const [renameValue, setRenameValue] = useState('')

  const entry = (
    key: string,
    label: string,
    target: SidebarSelection,
    extra?: React.ReactNode
  ): React.JSX.Element => (
    <button
      key={key}
      className={`sidebar-item${isSame(selection, target) ? ' sidebar-item-active' : ''}`}
      onClick={() => props.onSelect(target)}
    >
      <span className="sidebar-item-label">{label}</span>
      {extra}
    </button>
  )

  const commitCreate = (): void => {
    if (newName.trim()) props.onCreateCollection(newName.trim())
    setNewName('')
    setCreating(false)
  }

  const commitRename = (): void => {
    if (renamingId != null && renameValue.trim()) {
      props.onRenameCollection(renamingId, renameValue.trim())
    }
    setRenamingId(null)
    setRenameValue('')
  }

  return (
    <aside className="sidebar">
      <div className="sidebar-title">Marpic</div>

      {entry('history', '🕘 History', { kind: 'history' })}
      {entry('favorites', '★ Favorites', { kind: 'favorites' })}

      <div className="sidebar-heading">Apps</div>
      {apps.length === 0 && <div className="sidebar-empty">None yet</div>}
      {apps.map((app) => (
        <button
          key={`app-${app.name}`}
          className={`sidebar-item${
            isSame(selection, { kind: 'app', app: app.name }) ? ' sidebar-item-active' : ''
          }`}
          onClick={() => props.onSelect({ kind: 'app', app: app.name })}
        >
          <span className="sidebar-item-label sidebar-app">
            {app.icon ? (
              <img className="app-icon" src={app.icon} alt="" draggable={false} />
            ) : (
              <span className="app-icon-fallback">{app.name.charAt(0).toUpperCase()}</span>
            )}
            {app.name}
          </span>
          <span className="sidebar-count">{app.count}</span>
        </button>
      ))}

      <div className="sidebar-heading">Types</div>
      {types.length === 0 && <div className="sidebar-empty">None yet</div>}
      {types.map((facet) =>
        entry(
          `type-${facet.type}`,
          `${TYPE_ICONS[facet.type] ?? '•'} ${TYPE_LABELS[facet.type] ?? facet.type}`,
          { kind: 'type', type: facet.type },
          <span className="sidebar-count">{facet.count}</span>
        )
      )}

      <div className="sidebar-heading">
        Collections
        <button
          className="sidebar-add"
          title="New collection"
          onClick={() => setCreating(true)}
        >
          +
        </button>
      </div>
      {collections.map((collection) =>
        renamingId === collection.id ? (
          <input
            key={`col-${collection.id}`}
            className="sidebar-input"
            autoFocus
            value={renameValue}
            onChange={(event) => setRenameValue(event.target.value)}
            onBlur={commitRename}
            onKeyDown={(event) => {
              if (event.key === 'Enter') commitRename()
              if (event.key === 'Escape') setRenamingId(null)
            }}
          />
        ) : (
          <div key={`col-${collection.id}`} className="sidebar-collection">
            {entry(
              `collection-${collection.id}`,
              `🗂 ${collection.name}`,
              { kind: 'collection', id: collection.id },
              <span className="sidebar-count">{collection.count}</span>
            )}
            <button
              className="sidebar-mini"
              title="Rename"
              onClick={() => {
                setRenamingId(collection.id)
                setRenameValue(collection.name)
              }}
            >
              ✎
            </button>
            <button
              className="sidebar-mini"
              title="Delete collection"
              onClick={() => props.onDeleteCollection(collection.id)}
            >
              ✕
            </button>
          </div>
        )
      )}
      {creating && (
        <input
          className="sidebar-input"
          autoFocus
          placeholder="Collection name"
          value={newName}
          onChange={(event) => setNewName(event.target.value)}
          onBlur={commitCreate}
          onKeyDown={(event) => {
            if (event.key === 'Enter') commitCreate()
            if (event.key === 'Escape') {
              setCreating(false)
              setNewName('')
            }
          }}
        />
      )}
      {!creating && collections.length === 0 && <div className="sidebar-empty">None yet</div>}
    </aside>
  )
}
