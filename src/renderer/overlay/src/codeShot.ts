// Code Shot: wraps the selected crop in a macOS-style window (traffic lights,
// rounded corners, drop shadow) over a gradient background — pretty code
// screenshots in the style of ray.so / the reference mock.

export interface CodeShotPreset {
  id: string
  name: string
  from: string
  to: string
  // Gradient direction in degrees (0 = left→right).
  angle: number
}

export const CODE_SHOT_PRESETS: CodeShotPreset[] = [
  { id: 'amber', name: 'Amber', from: '#f7b733', to: '#e59a1f', angle: 135 },
  { id: 'dusk', name: 'Dusk', from: '#41295a', to: '#2f0743', angle: 135 },
  { id: 'ocean', name: 'Ocean', from: '#2193b0', to: '#6dd5ed', angle: 135 },
  { id: 'rose', name: 'Rose', from: '#ee9ca7', to: '#ffdde1', angle: 135 },
  { id: 'slate', name: 'Slate', from: '#232526', to: '#414345', angle: 135 }
]

export const CODE_SHOT_DEFAULT_PRESET = CODE_SHOT_PRESETS[0]

export function codeShotPresetById(id: string | null): CodeShotPreset {
  return CODE_SHOT_PRESETS.find((p) => p.id === id) ?? CODE_SHOT_DEFAULT_PRESET
}

function clampValue(v: number, min: number, max: number): number {
  return Math.min(Math.max(v, min), max)
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}

// Title bar color: sampled from the crop's top-left pixel so the chrome blends
// with the captured editor theme instead of clashing with it.
function sampleTopLeft(crop: HTMLCanvasElement): string {
  const ctx = crop.getContext('2d')
  if (!ctx) return '#282a36'
  try {
    const { data } = ctx.getImageData(2, 2, 1, 1)
    return `rgb(${data[0]}, ${data[1]}, ${data[2]})`
  } catch {
    return '#282a36'
  }
}

export function composeCodeShot(crop: HTMLCanvasElement, preset: CodeShotPreset): string | null {
  // Scale unit keeps chrome proportions sane from tiny snippets to 5K crops.
  const u = clampValue(crop.width / 900, 0.8, 3)
  const pad = clampValue(Math.round(crop.width * 0.09), 48, 160)
  const barH = Math.round(44 * u)
  const radius = Math.round(12 * u)
  const dotR = 6.5 * u
  const dotGap = 22 * u

  const winW = crop.width
  const winH = crop.height + barH
  const out = document.createElement('canvas')
  out.width = winW + pad * 2
  out.height = winH + pad * 2
  const ctx = out.getContext('2d')
  if (!ctx) return null

  // Gradient background.
  const rad = (preset.angle * Math.PI) / 180
  const cx = out.width / 2
  const cy = out.height / 2
  const gx = (Math.cos(rad) * out.width) / 2
  const gy = (Math.sin(rad) * out.height) / 2
  const gradient = ctx.createLinearGradient(cx - gx, cy - gy, cx + gx, cy + gy)
  gradient.addColorStop(0, preset.from)
  gradient.addColorStop(1, preset.to)
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, out.width, out.height)

  const wx = pad
  const wy = pad

  // Drop shadow under the window.
  ctx.save()
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)'
  ctx.shadowBlur = 48 * u
  ctx.shadowOffsetY = 18 * u
  roundRectPath(ctx, wx, wy, winW, winH, radius)
  ctx.fillStyle = '#000000'
  ctx.fill()
  ctx.restore()

  // Window body: title bar + crop, clipped to the rounded window shape.
  ctx.save()
  roundRectPath(ctx, wx, wy, winW, winH, radius)
  ctx.clip()
  ctx.fillStyle = sampleTopLeft(crop)
  ctx.fillRect(wx, wy, winW, barH)
  ctx.drawImage(crop, wx, wy + barH)
  ctx.restore()

  // Traffic lights.
  const lights = ['#ff5f57', '#febc2e', '#28c840']
  const ly = wy + barH / 2
  lights.forEach((color, i) => {
    ctx.beginPath()
    ctx.arc(wx + barH * 0.5 + i * dotGap, ly, dotR, 0, Math.PI * 2)
    ctx.fillStyle = color
    ctx.fill()
  })

  return out.toDataURL('image/png')
}
