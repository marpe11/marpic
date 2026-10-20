import { useEffect, useState } from 'react'
import type { Clipping } from '../../../shared/types'

interface PreviewModalProps {
  clipping: Clipping
  onClose: () => void
}

export function PreviewModal({ clipping, onClose }: PreviewModalProps): React.JSX.Element {
  const [dataUrl, setDataUrl] = useState<string | null>(null)
  const isImage = clipping.types.includes('image') || clipping.types.includes('screenshot')
  const isColor = clipping.types.includes('color')

  useEffect(() => {
    if (!isImage) return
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
  }, [clipping.id, isImage])

  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape' || event.key === ' ') {
        event.preventDefault()
        event.stopPropagation()
        onClose()
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [onClose])

  return (
    <div className="preview-overlay" onClick={onClose}>
      <div className="preview-modal" onClick={(event) => event.stopPropagation()}>
        <div className="preview-title">
          {clipping.contentPreview ?? clipping.types.join(', ')}
        </div>
        <div className="preview-body">
          {isImage && dataUrl ? (
            <img className="preview-image" src={dataUrl} alt="Preview" />
          ) : isColor ? (
            <div className="preview-color" style={{ background: clipping.content.trim() }}>
              {clipping.content.trim()}
            </div>
          ) : (
            <pre className="preview-text">{clipping.content}</pre>
          )}
        </div>
      </div>
    </div>
  )
}
