import {
  ARROW_HEAD_ANGLE,
  ARROW_HEAD_FACTOR,
  MARKER_ALPHA,
  type Point,
  type Rect,
  type Stroke
} from './types'

export type ResizeZone = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w'
export type SelectionHit = ResizeZone | 'move'

const HIT_MARGIN = 6
const MIN_SELECTION = 2

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}

export function normalizeRect(a: Point, b: Point): Rect {
  return {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    w: Math.abs(a.x - b.x),
    h: Math.abs(a.y - b.y)
  }
}

export function clampRectToView(rect: Rect, viewW: number, viewH: number): Rect {
  const w = clamp(rect.w, 0, viewW)
  const h = clamp(rect.h, 0, viewH)
  return {
    x: clamp(rect.x, 0, viewW - w),
    y: clamp(rect.y, 0, viewH - h),
    w,
    h
  }
}

export function hitTestSelection(sel: Rect, p: Point): SelectionHit | null {
  const m = HIT_MARGIN
  const x2 = sel.x + sel.w
  const y2 = sel.y + sel.h
  if (p.x < sel.x - m || p.x > x2 + m || p.y < sel.y - m || p.y > y2 + m) return null

  const nearLeft = Math.abs(p.x - sel.x) <= m
  const nearRight = Math.abs(p.x - x2) <= m
  const nearTop = Math.abs(p.y - sel.y) <= m
  const nearBottom = Math.abs(p.y - y2) <= m

  if (nearTop && nearLeft) return 'nw'
  if (nearTop && nearRight) return 'ne'
  if (nearBottom && nearLeft) return 'sw'
  if (nearBottom && nearRight) return 'se'
  if (nearTop) return 'n'
  if (nearBottom) return 's'
  if (nearLeft) return 'w'
  if (nearRight) return 'e'
  return 'move'
}

export function cursorForHit(hit: SelectionHit | null, dragging: boolean): string {
  if (!hit) return 'crosshair'
  switch (hit) {
    case 'move':
      return dragging ? 'grabbing' : 'grab'
    case 'nw':
    case 'se':
      return 'nwse-resize'
    case 'ne':
    case 'sw':
      return 'nesw-resize'
    case 'n':
    case 's':
      return 'ns-resize'
    case 'w':
    case 'e':
      return 'ew-resize'
  }
}

// Resizes keeping the opposite corner/edge anchored; result clamped to the view.
export function resizeSelection(
  sel: Rect,
  zone: ResizeZone,
  p: Point,
  viewW: number,
  viewH: number
): Rect {
  const x2 = sel.x + sel.w
  const y2 = sel.y + sel.h
  let nx = sel.x
  let ny = sel.y
  let nx2 = x2
  let ny2 = y2

  const px = clamp(p.x, 0, viewW)
  const py = clamp(p.y, 0, viewH)

  if (zone.includes('w')) nx = Math.min(px, x2 - MIN_SELECTION)
  if (zone.includes('e')) nx2 = Math.max(px, sel.x + MIN_SELECTION)
  if (zone.includes('n')) ny = Math.min(py, y2 - MIN_SELECTION)
  if (zone.includes('s')) ny2 = Math.max(py, sel.y + MIN_SELECTION)

  return { x: nx, y: ny, w: nx2 - nx, h: ny2 - ny }
}

export function drawStroke(ctx: CanvasRenderingContext2D, stroke: Stroke): void {
  if (stroke.kind === 'text') {
    ctx.save()
    ctx.fillStyle = stroke.color
    ctx.font = `${stroke.fontSize}px Verdana, sans-serif`
    ctx.textBaseline = 'top'
    const lines = stroke.text.split('\n')
    lines.forEach((line, i) => {
      ctx.fillText(line, stroke.x, stroke.y + i * stroke.fontSize * 1.2)
    })
    ctx.restore()
    return
  }

  const [p0, p1] = stroke.points
  if (!p0) return

  ctx.save()
  ctx.strokeStyle = stroke.color
  ctx.lineWidth = stroke.width
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  if (stroke.tool === 'marker') ctx.globalAlpha = MARKER_ALPHA

  switch (stroke.tool) {
    case 'pencil':
    case 'marker': {
      ctx.beginPath()
      stroke.points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)))
      ctx.stroke()
      break
    }
    case 'line': {
      if (!p1) break
      ctx.beginPath()
      ctx.moveTo(p0.x, p0.y)
      ctx.lineTo(p1.x, p1.y)
      ctx.stroke()
      break
    }
    case 'arrow': {
      if (!p1) break
      const dx = p1.x - p0.x
      const dy = p1.y - p0.y
      const length = Math.hypot(dx, dy)
      if (length === 0) break
      const angle = Math.atan2(dy, dx)
      const headLength = Math.min(stroke.width * ARROW_HEAD_FACTOR, length)
      ctx.beginPath()
      ctx.moveTo(p0.x, p0.y)
      ctx.lineTo(p1.x, p1.y)
      for (const sign of [1, -1] as const) {
        const headAngle = angle + Math.PI + sign * ARROW_HEAD_ANGLE
        ctx.moveTo(p1.x, p1.y)
        ctx.lineTo(p1.x + headLength * Math.cos(headAngle), p1.y + headLength * Math.sin(headAngle))
      }
      ctx.stroke()
      break
    }
    case 'ellipse': {
      if (!p1) break
      const r = normalizeRect(p0, p1)
      ctx.beginPath()
      ctx.ellipse(r.x + r.w / 2, r.y + r.h / 2, r.w / 2, r.h / 2, 0, 0, Math.PI * 2)
      ctx.stroke()
      break
    }
    case 'rectangle': {
      if (!p1) break
      const r = normalizeRect(p0, p1)
      ctx.strokeRect(r.x, r.y, r.w, r.h)
      break
    }
  }
  ctx.restore()
}

// Dashed white/black border around the selection (Lightshot style).
export function drawSelectionBorder(ctx: CanvasRenderingContext2D, sel: Rect): void {
  ctx.save()
  ctx.lineWidth = 1
  ctx.setLineDash([5, 5])
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.9)'
  ctx.strokeRect(sel.x + 0.5, sel.y + 0.5, sel.w, sel.h)
  ctx.lineDashOffset = 5
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)'
  ctx.strokeRect(sel.x + 0.5, sel.y + 0.5, sel.w, sel.h)
  ctx.restore()
}

// "%dx%d" badge pinned to the bottom-right of the selection, kept on screen.
export function drawSizeBadge(
  ctx: CanvasRenderingContext2D,
  sel: Rect,
  viewW: number,
  viewH: number
): void {
  const label = `${Math.round(sel.w)}x${Math.round(sel.h)}`
  ctx.save()
  ctx.font = '12px Arial, sans-serif'
  const textW = ctx.measureText(label).width
  const padX = 10
  const padY = 5
  const badgeW = textW + padX * 2
  const badgeH = 12 + padY * 2
  const gap = 4

  let bx = sel.x + sel.w - badgeW
  let by = sel.y + sel.h + gap
  if (by + badgeH > viewH) by = sel.y - badgeH - gap
  if (by < 0) by = sel.y + sel.h - badgeH - gap
  bx = clamp(bx, 0, viewW - badgeW)

  ctx.fillStyle = 'rgba(0, 0, 0, 0.75)'
  ctx.beginPath()
  ctx.roundRect(bx, by, badgeW, badgeH, 4)
  ctx.fill()
  ctx.fillStyle = '#ffffff'
  ctx.textBaseline = 'middle'
  ctx.fillText(label, bx + padX, by + badgeH / 2)
  ctx.restore()
}
