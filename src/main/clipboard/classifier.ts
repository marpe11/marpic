import type { ClippingType } from '../../shared/types'

// Pasta RE §2.2: regexes lifted from the binary strings.
const URL_REGEX = /^[A-Za-z0-9]+:\/\/\S+$/
const EMAIL_REGEX = /^[A-Z0-9a-z._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,64}$/
const COLOR_REGEXES = [
  /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/,
  /^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(?:,\s*(?:0|1|0?\.\d+)\s*)?\)$/,
  /^hsla?\(\s*\d{1,3}(?:deg)?\s*,\s*\d{1,3}%\s*,\s*\d{1,3}%\s*(?:,\s*(?:0|1|0?\.\d+)\s*)?\)$/
]
// Absolute paths (one per line), heuristic for copied files when the platform
// clipboard does not expose a file list through the W3C clipboard API.
const FILE_PATH_REGEX = /^(?:\/|~\/|[A-Za-z]:[\\/]|\\\\)\S*/

/**
 * Classifies clipboard text into Pasta-like types. A clipping may carry several
 * types at once (e.g. text + url). `text` is always the fallback.
 */
export function classifyText(text: string): ClippingType[] {
  const trimmed = text.trim()
  const types = new Set<ClippingType>(['text'])

  if (URL_REGEX.test(trimmed)) types.add('url')
  if (EMAIL_REGEX.test(trimmed)) types.add('email')
  if (COLOR_REGEXES.some((re) => re.test(trimmed))) types.add('color')

  const lines = trimmed.split('\n').map((l) => l.trim()).filter(Boolean)
  if (lines.length > 0 && lines.every((line) => FILE_PATH_REGEX.test(line))) {
    types.add('file')
  }

  return [...types]
}

export function isColorValue(text: string): boolean {
  const trimmed = text.trim()
  return COLOR_REGEXES.some((re) => re.test(trimmed))
}

/** Short single-line preview used in grids and for search indexing. */
export function makeContentPreview(content: string, maxLength = 200): string {
  const collapsed = content.replace(/\s+/g, ' ').trim()
  return collapsed.length > maxLength ? `${collapsed.slice(0, maxLength)}…` : collapsed
}
