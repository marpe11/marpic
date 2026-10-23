import { app, BrowserWindow, clipboard, ClipboardItem, desktopCapturer, dialog, screen } from 'electron'
import { createHash } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { unlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { insertClipping } from '../storage/db'
import type { OverlayCapture, ScreenshotSave } from '../../shared/types'

const captures = new Map<number, OverlayCapture>()

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

// Lightshot-style: "Screenshot at Oct 20 14-33-05.png"
export function suggestedScreenshotName(now: Date = new Date()): string {
  const pad = (n: number): string => String(n).padStart(2, '0')
  return `Screenshot at ${MONTHS[now.getMonth()]} ${pad(now.getDate())} ${pad(now.getHours())}-${pad(now.getMinutes())}-${pad(now.getSeconds())}.png`
}

function dataUrlToBuffer(dataUrl: string): Buffer {
  const comma = dataUrl.indexOf(',')
  return Buffer.from(comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl, 'base64')
}

function sha256(buffer: Buffer): string {
  return createHash('sha256').update(buffer).digest('hex')
}

// Captures every display at its physical resolution and keeps the images in
// memory until the overlays are closed (clearCaptures).
export async function captureAllScreens(): Promise<void> {
  const displays = screen.getAllDisplays()
  const thumbnailSize = {
    width: Math.max(...displays.map((d) => Math.round(d.size.width * d.scaleFactor))),
    height: Math.max(...displays.map((d) => Math.round(d.size.height * d.scaleFactor)))
  }
  const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize })

  captures.clear()
  const pool = [...sources]
  for (const display of displays) {
    // Preferred match: DesktopCapturerSource.display_id === Display.id.
    let source = pool.find((s) => s.display_id && String(s.display_id) === String(display.id))
    // Fallback: order returned by getSources matches getAllDisplays order on
    // the platforms where display_id is empty.
    if (!source) {
      const index = displays.indexOf(display)
      source = pool[index] ?? pool[0]
    }
    if (!source || source.thumbnail.isEmpty()) continue
    const thumbSize = source.thumbnail.getSize()
    captures.set(display.id, {
      displayId: display.id,
      dataUrl: source.thumbnail.toDataURL(),
      width: thumbSize.width,
      height: thumbSize.height,
      scaleFactor: display.scaleFactor
    })
  }
}

export function hasCaptures(): boolean {
  return captures.size > 0
}

export function getCapture(displayId: number): OverlayCapture | null {
  return captures.get(displayId) ?? null
}

// Window Shot injects its capture for the cursor display through here.
export function setCapture(capture: OverlayCapture): void {
  captures.set(capture.displayId, capture)
}

export function clearCaptures(): void {
  captures.clear()
}

export async function saveScreenshotToDisk(
  parent: BrowserWindow | null,
  payload: ScreenshotSave
): Promise<string | null> {
  const buffer = dataUrlToBuffer(payload.dataUrl)
  const options: Electron.SaveDialogOptions = {
    title: 'Save Screenshot',
    defaultPath: join(app.getPath('pictures'), payload.suggestedName ?? suggestedScreenshotName()),
    filters: [{ name: 'PNG Image', extensions: ['png'] }]
  }
  const result = parent
    ? await dialog.showSaveDialog(parent, options)
    : await dialog.showSaveDialog(options)
  if (result.canceled || !result.filePath) return null

  await writeFile(result.filePath, buffer)
  insertClipping({
    types: ['screenshot'],
    content: result.filePath,
    sourceApp: 'Screenshot',
    hash: sha256(buffer),
    blobPath: result.filePath,
    contentPreview: result.filePath
  })
  return result.filePath
}

export async function copyScreenshotToClipboard(dataUrl: string): Promise<void> {
  const buffer = dataUrlToBuffer(dataUrl)
  const hash = sha256(buffer)

  // Electron 44 clipboard is W3C-style (async, ClipboardItem-based); there is
  // no clipboard.writeImage in these typings.
  await clipboard.write([
    new ClipboardItem({ 'image/png': new Blob([Uint8Array.from(buffer)], { type: 'image/png' }) })
  ])

  // Persist the PNG so the history entry points at a real file on disk.
  const dir = join(app.getPath('userData'), 'blobs')
  mkdirSync(dir, { recursive: true })
  const filePath = join(dir, `screenshot-${Date.now()}-${hash.slice(0, 8)}.png`)
  await writeFile(filePath, buffer)

  insertClipping({
    types: ['screenshot'],
    content: filePath,
    sourceApp: 'Screenshot',
    hash,
    blobPath: filePath,
    contentPreview: filePath
  })
}

export async function printScreenshot(dataUrl: string): Promise<void> {
  const buffer = dataUrlToBuffer(dataUrl)
  // Print from a file: huge data: URLs are unreliable as loadURL payloads.
  const tmpFile = join(tmpdir(), `marpic-print-${Date.now()}.png`)
  await writeFile(tmpFile, buffer)

  const win = new BrowserWindow({ show: false, webPreferences: { sandbox: true } })
  try {
    await win.loadFile(tmpFile)
    await new Promise<void>((resolve) => {
      win.webContents.print({}, () => resolve())
    })
  } finally {
    win.destroy()
    await unlink(tmpFile).catch(() => {})
  }
}
