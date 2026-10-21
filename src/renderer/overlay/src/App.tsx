import { useEffect, useRef, useState } from 'react'
import {
  clamp,
  clampRectToView,
  cursorForHit,
  drawSelectionBorder,
  drawSizeBadge,
  drawStroke,
  hitTestSelection,
  normalizeRect,
  resizeSelection,
  type ResizeZone
} from './draw'
import { TextField, type TextDraft } from './TextField'
import {
  ActionsToolbar,
  ACTIONS_TOOLBAR_SIZE,
  DrawToolbar,
  DRAW_TOOLBAR_SIZE,
  type ActionId
} from './Toolbars'
import {
  DEFAULT_COLOR,
  DIM_ALPHA,
  FONT_SIZE_DEFAULT,
  BLUR_SIZE_DEFAULT,
  BLUR_SIZE_MAX,
  BLUR_SIZE_MIN,
  STORAGE_KEYS,
  STROKE_WIDTH_DEFAULT,
  STROKE_WIDTH_MAX,
  STROKE_WIDTH_MIN,
  type BlurSource,
  type DrawStroke,
  type Point,
  type Rect,
  type Stroke,
  type ToolId
} from './types'

type DragSession =
  | { mode: 'create'; start: Point }
  | { mode: 'move'; offsetX: number; offsetY: number }
  | { mode: 'resize'; zone: ResizeZone }
  | { mode: 'draw' }
  | { mode: 'blur'; start: Point }

interface EditorState {
  viewW: number
  viewH: number
  selection: Rect | null
  strokes: Stroke[]
  liveStroke: DrawStroke | null
  liveBlur: Rect | null
  activeTool: ToolId | null
  color: string
  strokeWidth: number
  blurSize: number
  drag: DragSession | null
  textDraft: TextDraft | null
}

const MIN_SELECTION = 2

function loadColor(): string {
  return localStorage.getItem(STORAGE_KEYS.color) ?? DEFAULT_COLOR
}

function loadFontSize(): number {
  const stored = Number(localStorage.getItem(STORAGE_KEYS.fontSize))
  return Number.isFinite(stored) && stored > 0 ? stored : FONT_SIZE_DEFAULT
}

export default function App(): React.JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const imgRef = useRef<HTMLImageElement | null>(null)
  const st = useRef<EditorState>({
    viewW: window.innerWidth,
    viewH: window.innerHeight,
    selection: null,
    strokes: [],
    liveStroke: null,
    liveBlur: null,
    activeTool: null,
    color: loadColor(),
    strokeWidth: STROKE_WIDTH_DEFAULT,
    blurSize: BLUR_SIZE_DEFAULT,
    drag: null,
    textDraft: null
  })
  const [, setTick] = useState(0)
  const bump = (): void => setTick((t) => t + 1)

  const isMac = navigator.userAgent.includes('Mac')
  const shortcutPrefix = isMac ? '⌘' : 'Ctrl+'

  const render = (): void => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const s = st.current
    const img = imgRef.current

    ctx.setTransform(window.devicePixelRatio, 0, 0, window.devicePixelRatio, 0, 0)
    ctx.clearRect(0, 0, s.viewW, s.viewH)

    if (img) {
      // Dimming: whole screenshot at 50% alpha over the (transparent) desktop.
      ctx.globalAlpha = DIM_ALPHA
      ctx.drawImage(img, 0, 0, s.viewW, s.viewH)
      ctx.globalAlpha = 1
    } else {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.5)'
      ctx.fillRect(0, 0, s.viewW, s.viewH)
    }

    const sel = s.selection
    if (img && sel && sel.w > 0 && sel.h > 0) {
      const scaleX = img.naturalWidth / s.viewW
      const scaleY = img.naturalHeight / s.viewH
      // Selected region redrawn at full brightness.
      ctx.drawImage(
        img,
        sel.x * scaleX,
        sel.y * scaleY,
        sel.w * scaleX,
        sel.h * scaleY,
        sel.x,
        sel.y,
        sel.w,
        sel.h
      )
    }

    const blurSource: BlurSource = {
      img,
      scaleX: img ? img.naturalWidth / s.viewW : 1,
      scaleY: img ? img.naturalHeight / s.viewH : 1
    }
    for (const stroke of s.strokes) drawStroke(ctx, stroke, blurSource)
    if (s.liveStroke) drawStroke(ctx, s.liveStroke, blurSource)
    if (s.liveBlur && s.liveBlur.w > 0 && s.liveBlur.h > 0) {
      drawStroke(ctx, { kind: 'blur', ...s.liveBlur, blockSize: s.blurSize }, blurSource)
    }

    if (sel && sel.w >= MIN_SELECTION && sel.h >= MIN_SELECTION) {
      drawSelectionBorder(ctx, sel)
      drawSizeBadge(ctx, sel, s.viewW, s.viewH)
    }
  }

  // Loads the frozen capture for this display (id arrives via URL hash).
  useEffect(() => {
    const canvas = canvasRef.current
    if (canvas) {
      canvas.width = window.innerWidth * window.devicePixelRatio
      canvas.height = window.innerHeight * window.devicePixelRatio
    }
    render()

    const displayId = Number(new URLSearchParams(window.location.hash.slice(1)).get('displayId'))
    if (!window.marpic || !Number.isFinite(displayId)) return

    let cancelled = false
    window.marpic
      .getOverlayCapture(displayId)
      .then((capture) => {
        if (cancelled || !capture) return
        const img = new Image()
        img.onload = () => {
          if (cancelled) return
          imgRef.current = img
          render()
        }
        img.src = capture.dataUrl
      })
      .catch((error: unknown) => console.error('getOverlayCapture failed:', error))

    const onResize = (): void => {
      st.current.viewW = window.innerWidth
      st.current.viewH = window.innerHeight
      if (canvasRef.current) {
        canvasRef.current.width = window.innerWidth * window.devicePixelRatio
        canvasRef.current.height = window.innerHeight * window.devicePixelRatio
      }
      render()
      bump()
    }
    window.addEventListener('resize', onResize)
    return () => {
      cancelled = true
      window.removeEventListener('resize', onResize)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const commitText = (): void => {
    const s = st.current
    const draft = s.textDraft
    if (!draft) return
    if (draft.text.trim().length > 0) {
      s.strokes.push({
        kind: 'text',
        x: draft.x,
        y: draft.y,
        text: draft.text,
        fontSize: draft.fontSize,
        color: s.color
      })
      localStorage.setItem(STORAGE_KEYS.fontSize, String(draft.fontSize))
    }
    s.textDraft = null
    render()
    bump()
  }

  const undo = (): void => {
    const s = st.current
    s.strokes.pop()
    // Lightshot: emptying the stack deselects the tool.
    if (s.strokes.length === 0) s.activeTool = null
    render()
    bump()
  }

  const selectFullScreen = (): void => {
    const s = st.current
    s.selection = { x: 0, y: 0, w: s.viewW, h: s.viewH }
    render()
    bump()
  }

  // Final composition: crop × scaleFactor plus every stroke rasterized.
  const composeFinal = (): string | null => {
    const s = st.current
    const img = imgRef.current
    const sel = s.selection
    if (!img || !sel || sel.w < MIN_SELECTION || sel.h < MIN_SELECTION) return null

    const scaleX = img.naturalWidth / s.viewW
    const scaleY = img.naturalHeight / s.viewH
    const out = document.createElement('canvas')
    out.width = Math.max(1, Math.round(sel.w * scaleX))
    out.height = Math.max(1, Math.round(sel.h * scaleY))
    const ctx = out.getContext('2d')
    if (!ctx) return null

    ctx.drawImage(
      img,
      sel.x * scaleX,
      sel.y * scaleY,
      sel.w * scaleX,
      sel.h * scaleY,
      0,
      0,
      out.width,
      out.height
    )
    ctx.scale(scaleX, scaleY)
    ctx.translate(-sel.x, -sel.y)
    const blurSource: BlurSource = { img, scaleX, scaleY }
    for (const stroke of s.strokes) drawStroke(ctx, stroke, blurSource)
    return out.toDataURL('image/png')
  }

  const runAction = (action: ActionId): void => {
    if (!window.marpic) {
      console.error(`[overlay] action "${action}" aborted: window.marpic unavailable (preload?)`)
      return
    }
    if (action === 'close') {
      window.marpic.closeOverlays().catch((error: unknown) => console.error('[overlay] close failed:', error))
      return
    }
    const dataUrl = composeFinal()
    if (!dataUrl) {
      console.warn(`[overlay] action "${action}" ignored: no selection or no capture`)
      return
    }
    // The main process closes the overlays after a successful action.
    const promise =
      action === 'save'
        ? window.marpic.saveScreenshot({ dataUrl })
        : action === 'copy'
          ? window.marpic.copyScreenshot(dataUrl)
          : window.marpic.printScreenshot(dataUrl)
    promise
      .then((result) => {
        if (action === 'save' && result === null) {
          console.log('[overlay] save canceled by user')
        }
      })
      .catch((error: unknown) => console.error(`[overlay] ${action} failed:`, error))
  }

  const setCursor = (cursor: string): void => {
    if (canvasRef.current) canvasRef.current.style.cursor = cursor
  }

  const pointFromEvent = (e: React.MouseEvent): Point => ({ x: e.clientX, y: e.clientY })

  // SVG icons inside buttons are SVGElement, not HTMLElement — the guard must
  // match any Element or a mousedown on an icon punches through to the canvas
  // and destroys the selection (and the toolbars) before the click completes.
  const isOnChrome = (e: React.MouseEvent | React.WheelEvent): boolean =>
    e.target instanceof Element && e.target.closest('.toolbar, .text-field') !== null

  const onMouseDown = (e: React.MouseEvent): void => {
    if (e.button !== 0 || isOnChrome(e)) return
    const s = st.current
    const p = pointFromEvent(e)

    // Clicking away while a text draft is open commits it first.
    if (s.textDraft) commitText()

    if (s.activeTool === 'text') {
      s.textDraft = { x: p.x, y: p.y, text: '', fontSize: loadFontSize() }
      bump()
      return
    }

    if (s.activeTool === 'blur') {
      s.drag = { mode: 'blur', start: p }
      s.liveBlur = { x: p.x, y: p.y, w: 0, h: 0 }
      setCursor('none')
      render()
      return
    }

    if (s.activeTool) {
      s.liveStroke = {
        kind: 'draw',
        tool: s.activeTool,
        color: s.color,
        width: s.strokeWidth,
        points: [p, p]
      }
      s.drag = { mode: 'draw' }
      setCursor('none') // Lightshot hides the cursor while drawing
      render()
      return
    }

    const sel = s.selection
    const hit = sel ? hitTestSelection(sel, p) : null
    if (hit && sel) {
      s.drag =
        hit === 'move'
          ? { mode: 'move', offsetX: p.x - sel.x, offsetY: p.y - sel.y }
          : { mode: 'resize', zone: hit }
    } else {
      s.drag = { mode: 'create', start: p }
      s.selection = { x: p.x, y: p.y, w: 0, h: 0 }
    }
    render()
    bump()
  }

  const onMouseMove = (e: React.MouseEvent): void => {
    const s = st.current
    const p = pointFromEvent(e)
    const drag = s.drag

    if (!drag) {
      const hit = s.selection ? hitTestSelection(s.selection, p) : null
      setCursor(s.activeTool ? 'crosshair' : cursorForHit(hit, false))
      return
    }

    switch (drag.mode) {
      case 'create':
        s.selection = clampRectToView(normalizeRect(drag.start, p), s.viewW, s.viewH)
        break
      case 'move':
        if (s.selection) {
          s.selection = clampRectToView(
            {
              ...s.selection,
              x: p.x - drag.offsetX,
              y: p.y - drag.offsetY
            },
            s.viewW,
            s.viewH
          )
        }
        break
      case 'resize':
        if (s.selection) {
          s.selection = resizeSelection(s.selection, drag.zone, p, s.viewW, s.viewH)
        }
        break
      case 'draw':
        if (s.liveStroke) {
          if (s.liveStroke.tool === 'pencil' || s.liveStroke.tool === 'marker') {
            s.liveStroke.points.push(p)
          } else {
            s.liveStroke.points[1] = p
          }
        }
        break
      case 'blur':
        s.liveBlur = clampRectToView(normalizeRect(drag.start, p), s.viewW, s.viewH)
        break
    }
    render()
    bump()
  }

  const onMouseUp = (): void => {
    const s = st.current
    const drag = s.drag
    if (!drag) return

    if (drag.mode === 'draw') {
      if (s.liveStroke) {
        const [p0, p1] = s.liveStroke.points
        const moved = p1 && (p0.x !== p1.x || p0.y !== p1.y || s.liveStroke.points.length > 2)
        if (moved) s.strokes.push(s.liveStroke)
        s.liveStroke = null
      }
      setCursor('crosshair')
    } else if (drag.mode === 'blur') {
      if (s.liveBlur && s.liveBlur.w >= MIN_SELECTION && s.liveBlur.h >= MIN_SELECTION) {
        s.strokes.push({ kind: 'blur', ...s.liveBlur, blockSize: s.blurSize })
      }
      s.liveBlur = null
      setCursor('crosshair')
    } else if (drag.mode === 'create') {
      // Click without drag on empty space clears the selection.
      if (s.selection && (s.selection.w < MIN_SELECTION || s.selection.h < MIN_SELECTION)) {
        s.selection = null
      }
    }
    s.drag = null
    render()
    bump()
  }

  const onDoubleClick = (e: React.MouseEvent): void => {
    if (isOnChrome(e)) return
    const s = st.current
    const isFull =
      s.selection &&
      s.selection.x === 0 &&
      s.selection.y === 0 &&
      s.selection.w === s.viewW &&
      s.selection.h === s.viewH
    s.selection = isFull ? null : { x: 0, y: 0, w: s.viewW, h: s.viewH }
    render()
    bump()
  }

  const adjustBrush = (delta: number): void => {
    const s = st.current
    if (s.activeTool === 'blur') {
      s.blurSize = clamp(s.blurSize + delta, BLUR_SIZE_MIN, BLUR_SIZE_MAX)
    } else {
      s.strokeWidth = clamp(s.strokeWidth + delta, STROKE_WIDTH_MIN, STROKE_WIDTH_MAX)
    }
    if (s.liveBlur) render()
    bump()
  }

  const onWheel = (e: React.WheelEvent): void => {
    const s = st.current
    if (s.textDraft) return // the text field adjusts font size itself
    adjustBrush(e.deltaY < 0 ? 1 : -1)
  }

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent): void => {
      const s = st.current
      const mod = e.metaKey || e.ctrlKey
      const key = e.key.toLowerCase()

      if (e.key === 'Escape') {
        if (s.textDraft) {
          s.textDraft = null
          bump()
        } else if (s.activeTool) {
          // Release the tool (and any half-drawn stroke) like Lightshot.
          s.activeTool = null
          s.liveStroke = null
          s.liveBlur = null
          s.drag = null
          setCursor('crosshair')
          render()
          bump()
        } else {
          void window.marpic?.closeOverlays()
        }
        return
      }

      if (mod && key === 'z') {
        e.preventDefault()
        undo()
        return
      }
      if (mod && (key === 'a' || key === 'f')) {
        e.preventDefault()
        selectFullScreen()
        return
      }
      if (mod && (key === '=' || key === '+')) {
        e.preventDefault()
        adjustBrush(1)
        return
      }
      if (mod && key === '-') {
        e.preventDefault()
        adjustBrush(-1)
        return
      }
      if (mod && key === 's') {
        e.preventDefault()
        runAction('save')
        return
      }
      if (mod && key === 'c') {
        e.preventDefault()
        runAction('copy')
        return
      }
      if (mod && key === 'p') {
        e.preventDefault()
        runAction('print')
        return
      }
      if (mod && key === 'x') {
        e.preventDefault()
        runAction('close')
        return
      }

      if (e.key.startsWith('Arrow') && s.selection) {
        e.preventDefault()
        const step = e.repeat ? 2 : 1
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0
        const sel = s.selection
        if (e.shiftKey) {
          // Shift+arrows resizes (bottom/right edge), clamped to the screen.
          s.selection = {
            ...sel,
            w: clamp(sel.w + dx, MIN_SELECTION, s.viewW - sel.x),
            h: clamp(sel.h + dy, MIN_SELECTION, s.viewH - sel.y)
          }
        } else {
          s.selection = clampRectToView({ ...sel, x: sel.x + dx, y: sel.y + dy }, s.viewW, s.viewH)
        }
        render()
        bump()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const s = st.current
  const sel =
    s.selection && s.selection.w >= MIN_SELECTION && s.selection.h >= MIN_SELECTION
      ? s.selection
      : null

  // Toolbar placement: beside/below the selection, always inside the screen.
  let drawToolbarPos: { left: number; top: number } | null = null
  let actionsToolbarPos: { left: number; top: number } | null = null
  if (sel) {
    const dw = DRAW_TOOLBAR_SIZE.width
    const dh = DRAW_TOOLBAR_SIZE.height
    let dLeft = sel.x + sel.w + 10
    if (dLeft + dw > s.viewW) dLeft = sel.x - dw - 10
    if (dLeft < 0) dLeft = Math.max(4, sel.x + sel.w - dw - 4) // inside the selection
    drawToolbarPos = {
      left: dLeft,
      top: clamp(sel.y + sel.h / 2 - dh / 2, 4, Math.max(4, s.viewH - dh - 4))
    }

    const aw = ACTIONS_TOOLBAR_SIZE.width
    const ah = ACTIONS_TOOLBAR_SIZE.height
    let aTop = sel.y + sel.h + 10
    if (aTop + ah > s.viewH) aTop = sel.y - ah - 10
    if (aTop < 0) aTop = Math.max(4, sel.y + sel.h - ah - 4)
    actionsToolbarPos = {
      left: clamp(sel.x + sel.w / 2 - aw / 2, 4, Math.max(4, s.viewW - aw - 4)),
      top: aTop
    }
  }

  return (
    <div
      className="overlay-root"
      onMouseDown={onMouseDown}
      onMouseMove={onMouseMove}
      onMouseUp={onMouseUp}
      onDoubleClick={onDoubleClick}
      onWheel={onWheel}
    >
      <canvas ref={canvasRef} className="overlay-canvas" />
      {s.textDraft && (
        <TextField
          draft={s.textDraft}
          color={s.color}
          onChange={(draft) => {
            st.current.textDraft = draft
            bump()
          }}
          onCommit={commitText}
          onCancel={() => {
            st.current.textDraft = null
            bump()
          }}
        />
      )}
      {sel && drawToolbarPos && (
        <DrawToolbar
          left={drawToolbarPos.left}
          top={drawToolbarPos.top}
          activeTool={s.activeTool}
          color={s.color}
          canUndo={s.strokes.length > 0}
          shortcutPrefix={shortcutPrefix}
          onSelectTool={(tool) => {
            st.current.activeTool = tool
            bump()
          }}
          onColorChange={(color) => {
            st.current.color = color
            localStorage.setItem(STORAGE_KEYS.color, color)
            render()
            bump()
          }}
          onUndo={undo}
        />
      )}
      {sel && actionsToolbarPos && (
        <ActionsToolbar
          left={actionsToolbarPos.left}
          top={actionsToolbarPos.top}
          shortcutPrefix={shortcutPrefix}
          onAction={runAction}
        />
      )}
    </div>
  )
}
