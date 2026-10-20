import { useEffect, useRef, useState } from 'react'
import type { Clipping, CollectionWithCount } from '../../../shared/types'

export interface ContextMenuState {
  x: number
  y: number
  clipping: Clipping
}

interface ContextMenuProps {
  state: ContextMenuState
  collections: CollectionWithCount[]
  onClose: () => void
  onCopy: (asPlainText: boolean) => void
  onPaste: () => void
  onToggleFavorite: () => void
  onAssign: (collectionId: number | null) => void
  onDelete: () => void
}

export function ContextMenu(props: ContextMenuProps): React.JSX.Element {
  const { state, collections } = props
  const ref = useRef<HTMLDivElement>(null)
  const [collectionsOpen, setCollectionsOpen] = useState(false)

  useEffect(() => {
    const onDown = (event: MouseEvent): void => {
      if (ref.current && !ref.current.contains(event.target as Node)) props.onClose()
    }
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        props.onClose()
      }
    }
    window.addEventListener('mousedown', onDown, true)
    window.addEventListener('keydown', onKey, true)
    return () => {
      window.removeEventListener('mousedown', onDown, true)
      window.removeEventListener('keydown', onKey, true)
    }
  }, [props])

  const item = (
    label: string,
    onClick: () => void,
    disabled = false
  ): React.JSX.Element => (
    <button
      className="menu-item"
      disabled={disabled}
      onClick={() => {
        props.onClose()
        onClick()
      }}
    >
      {label}
    </button>
  )

  return (
    <div
      ref={ref}
      className="context-menu"
      style={{
        left: Math.min(state.x, window.innerWidth - 220),
        top: Math.min(state.y, window.innerHeight - 280)
      }}
    >
      {item('Copy', () => props.onCopy(false))}
      {item('Copy as Plain Text', () => props.onCopy(true))}
      {item('Paste', props.onPaste)}
      <div className="menu-separator" />
      {item(
        state.clipping.favorite ? 'Remove from Favorites' : 'Add to Favorites',
        props.onToggleFavorite
      )}
      <div
        className="menu-item menu-submenu-parent"
        onMouseEnter={() => setCollectionsOpen(true)}
        onMouseLeave={() => setCollectionsOpen(false)}
      >
        Add to Collection <span className="menu-arrow">▸</span>
        {collectionsOpen && (
          <div className="menu-submenu">
            <button
              className="menu-item"
              onClick={() => {
                props.onClose()
                props.onAssign(null)
              }}
            >
              None
            </button>
            {collections.map((collection) => (
              <button
                key={collection.id}
                className={`menu-item${
                  state.clipping.collectionId === collection.id ? ' menu-item-active' : ''
                }`}
                onClick={() => {
                  props.onClose()
                  props.onAssign(collection.id)
                }}
              >
                {collection.name}
              </button>
            ))}
            {collections.length === 0 && (
              <div className="menu-item menu-item-disabled">No collections</div>
            )}
          </div>
        )}
      </div>
      <div className="menu-separator" />
      {item('Delete', props.onDelete)}
    </div>
  )
}
