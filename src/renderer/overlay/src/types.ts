export type DrawToolId = 'pencil' | 'line' | 'arrow' | 'ellipse' | 'rectangle' | 'marker'
export type ToolId = DrawToolId | 'text' | 'blur'

export interface Point {
  x: number
  y: number
}

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export interface DrawStroke {
  kind: 'draw'
  tool: DrawToolId
  color: string
  width: number
  // pencil/marker: every sampled point; shapes: [start, current]
  points: Point[]
}

export interface TextStroke {
  kind: 'text'
  color: string
  x: number
  y: number
  text: string
  fontSize: number
}

// Pixelate/mosaic region: deterministic, no ctx.filter dependency.
export interface BlurStroke {
  kind: 'blur'
  x: number
  y: number
  w: number
  h: number
  blockSize: number
}

export type Stroke = DrawStroke | TextStroke | BlurStroke

// Where a blur stroke samples its pixels from (screenshot image space).
// offsetX/offsetY are the view-space origin of the image (non-zero when the
// capture is letterboxed, e.g. Window Shot).
export interface BlurSource {
  img: HTMLImageElement | null
  scaleX: number
  scaleY: number
  offsetX: number
  offsetY: number
}

// Lightshot constants (docs/re/lightshot-spec.md §4.2/§5).
export const STROKE_WIDTH_MIN = 3
export const STROKE_WIDTH_MAX = 50
export const STROKE_WIDTH_DEFAULT = 3
export const FONT_SIZE_MIN = 10
export const FONT_SIZE_MAX = 250
export const FONT_SIZE_DEFAULT = 24
export const MARKER_ALPHA = 0.3
export const ARROW_HEAD_ANGLE = Math.PI / 16 // ±11.25°
export const ARROW_HEAD_FACTOR = 4
export const DIM_ALPHA = 0.5
// Lightshot-style fade-in of the dim veil when the overlay opens (ms).
export const DIM_FADE_MS = 300
export const DEFAULT_COLOR = '#ff0000'
export const BLUR_SIZE_MIN = 4
export const BLUR_SIZE_MAX = 40
export const BLUR_SIZE_DEFAULT = 10

export const STORAGE_KEYS = {
  color: 'marpic.overlay.color',
  fontSize: 'marpic.overlay.fontSize',
  codeShotBg: 'marpic.overlay.codeShotBg'
} as const
