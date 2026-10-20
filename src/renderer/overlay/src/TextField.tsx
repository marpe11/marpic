import { useEffect, useRef } from 'react'
import { FONT_SIZE_MAX, FONT_SIZE_MIN } from './types'

export interface TextDraft {
  x: number
  y: number
  text: string
  fontSize: number
}

interface TextFieldProps {
  draft: TextDraft
  color: string
  onChange: (draft: TextDraft) => void
  onCommit: () => void
  onCancel: () => void
}

// Floating text input for the Text tool: draggable, scroll resizes the font
// (10–250), Enter/Tab commits (rasterizes), Esc cancels.
export function TextField(props: TextFieldProps): React.JSX.Element {
  const { draft } = props
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  const onMouseDown = (e: React.MouseEvent): void => {
    if (e.button !== 0) return
    const start = { offsetX: e.clientX - draft.x, offsetY: e.clientY - draft.y, moved: false }

    const onMove = (ev: MouseEvent): void => {
      const nx = ev.clientX - start.offsetX
      const ny = ev.clientY - start.offsetY
      if (start.moved || Math.hypot(nx - draft.x, ny - draft.y) > 3) {
        start.moved = true
        props.onChange({ ...draft, x: Math.max(0, nx), y: Math.max(0, ny) })
      }
    }
    const onUp = (): void => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
      inputRef.current?.focus()
    }
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
  }

  return (
    <div
      className="text-field"
      style={{ left: draft.x, top: draft.y }}
      onMouseDown={onMouseDown}
      onWheel={(e) => {
        e.stopPropagation()
        const next = Math.ceil(draft.fontSize + (e.deltaY < 0 ? 1 : -1))
        props.onChange({
          ...draft,
          fontSize: Math.min(FONT_SIZE_MAX, Math.max(FONT_SIZE_MIN, next))
        })
      }}
    >
      <input
        ref={inputRef}
        type="text"
        value={draft.text}
        spellCheck={false}
        style={{
          color: props.color,
          fontSize: `${draft.fontSize}px`,
          fontFamily: 'Verdana, sans-serif'
        }}
        onChange={(e) => props.onChange({ ...draft, text: e.target.value })}
        onKeyDown={(e) => {
          e.stopPropagation()
          if (e.key === 'Enter' || e.key === 'Tab') {
            e.preventDefault()
            props.onCommit()
          } else if (e.key === 'Escape') {
            e.preventDefault()
            props.onCancel()
          }
        }}
      />
    </div>
  )
}
