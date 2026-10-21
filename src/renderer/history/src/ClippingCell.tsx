import { useEffect, useState } from 'react'
import type { Clipping } from '../../../shared/types'
import { timeAgo } from './time'

interface ClippingCellProps {
  clipping: Clipping
  selected: boolean
  revealSensitive: boolean
  shortcutBadge: number | null
  onSelect: () => void
  onActivate: () => void
  onToggleFavorite: () => void
  onContextMenu: (x: number, y: number) => void
}

function fileNames(content: string): string[] {
  return content
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((path) => path.split(/[\\/]/).pop() ?? path)
}

function Thumbnail({ clipping }: { clipping: Clipping }): React.JSX.Element {
  const [dataUrl, setDataUrl] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    window.marpic
      .getClippingBlob(clipping.id)
      .then((url) => {
        if (!cancelled) setDataUrl(url)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [clipping.id, clipping.hash])

  if (!dataUrl) {
    return <div className="cell-image-placeholder">{clipping.contentPreview ?? 'Image'}</div>
  }
  return <img className="cell-image" src={dataUrl} alt={clipping.contentPreview ?? 'Image'} draggable={false} />
}

export function ClippingCell(props: ClippingCellProps): React.JSX.Element {
  const { clipping, selected, revealSensitive, shortcutBadge } = props
  const isColor = clipping.types.includes('color')
  const isImage = clipping.types.includes('image') || clipping.types.includes('screenshot')
  const isFile = clipping.types.includes('file')
  const isEmail = clipping.types.includes('email')
  const isUrl = clipping.types.includes('url')
  const obfuscated = clipping.sensitive && !revealSensitive

  let body: React.JSX.Element
  if (obfuscated) {
    body = <div className="cell-text cell-sensitive">••••••••</div>
  } else if (isColor) {
    body = (
      <div className="cell-color" style={{ background: clipping.content.trim() }}>
        <span className="cell-color-value">{clipping.content.trim()}</span>
      </div>
    )
  } else if (isImage) {
    body = <Thumbnail clipping={clipping} />
  } else if (isFile) {
    const names = fileNames(clipping.content)
    body = (
      <div className="cell-file">
        <span className="cell-file-icon">📄</span>
        <span className="cell-file-name">
          {names[0]}
          {names.length > 1 ? ` +${names.length - 1} more` : ''}
        </span>
      </div>
    )
  } else if (isEmail) {
    body = <div className="cell-text cell-email">✉ {clipping.contentPreview ?? clipping.content}</div>
  } else if (isUrl) {
    body = <div className="cell-text cell-url">🔗 {clipping.contentPreview ?? clipping.content}</div>
  } else {
    body = <div className="cell-text">{clipping.contentPreview ?? clipping.content}</div>
  }

  return (
    <div
      className={`cell${selected ? ' cell-selected' : ''}${isColor && !obfuscated ? ' cell-color-wrap' : ''}`}
      onClick={props.onSelect}
      onDoubleClick={props.onActivate}
      onContextMenu={(event) => {
        event.preventDefault()
        props.onSelect()
        props.onContextMenu(event.clientX, event.clientY)
      }}
    >
      <div className="cell-body">{body}</div>
      <div className="cell-footer">
        {clipping.sourceIcon ? (
          <img className="app-icon cell-app-icon" src={clipping.sourceIcon} alt="" draggable={false} />
        ) : (
          clipping.sourceApp && (
            <span className="app-icon-fallback cell-app-icon-fallback">
              {clipping.sourceApp.charAt(0).toUpperCase()}
            </span>
          )
        )}
        <span className="cell-app">{clipping.sourceApp ?? 'Unknown'}</span>
        <span className="cell-time">{timeAgo(clipping.createdAt)}</span>
        <button
          className={`cell-star${clipping.favorite ? ' cell-star-on' : ''}`}
          title={clipping.favorite ? 'Remove from favorites' : 'Add to favorites'}
          onClick={(event) => {
            event.stopPropagation()
            props.onToggleFavorite()
          }}
        >
          {clipping.favorite ? '★' : '☆'}
        </button>
      </div>
      {shortcutBadge != null && <div className="cell-badge">⌘{shortcutBadge}</div>}
      {clipping.sensitive && <div className="cell-lock">🔒</div>}
    </div>
  )
}
