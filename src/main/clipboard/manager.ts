import { clipboard, ClipboardItem, nativeImage } from 'electron'
import { createHash } from 'node:crypto'
import type { Clipping, ClippingType } from '../../shared/types'
import { classifyText, makeContentPreview } from './classifier'
import { getAppIconDataUrl, getFrontmostAppInfo, isPasswordManagerApp } from './sourceApp'
import { ClipboardWatcher, hashContent, type ClipboardChange } from './watcher'
import { cleanOrphanBlobs, deleteBlob, readBlobBuffer, saveBlob } from '../storage/blobs'
import {
  evictOverflow,
  findClippingByHash,
  getClipping,
  insertClipping,
  listRecentBlobClippings,
  touchClippingByHash,
  upgradeClippingWithImage
} from '../storage/db'
import { getSetting } from '../storage/settings'
import { broadcastClippingsChanged } from '../windows/historyWindow'

export const SCREENSHOT_SOURCE_APP = 'Screenshot'

// A text-only clipping captured within this window gets upgraded (not
// duplicated) when the image representation of the same copy arrives later.
const UPGRADE_WINDOW_MS = 60_000

function sha256(data: string | Buffer): string {
  return createHash('sha256').update(data).digest('hex')
}

/**
 * Pixel-level hash: decodes the image and hashes dimensions + raw bitmap.
 * The system clipboard re-encodes images on write/read, so byte-level sha256 of
 * the PNG is NOT stable — the same image produces different bytes. The bitmap
 * survives re-encoding, which lets us dedupe against clippings written by other
 * modules (e.g. the screenshot Copy flow) that hash the original PNG bytes.
 */
function bitmapHash(png: Buffer): string | null {
  try {
    const image = nativeImage.createFromBuffer(png)
    const size = image.getSize()
    if (size.width === 0 || size.height === 0) return null
    const hash = createHash('sha256')
    hash.update(`${size.width}x${size.height}:`)
    hash.update(image.toBitmap())
    return hash.digest('hex')
  } catch {
    return null
  }
}

/**
 * Coordinates capture: watcher events → classification → source-app/sensitive
 * detection → storage, plus writes back to the clipboard with an auto-restore
 * guard. Also the entry point for the screenshot module (`addScreenshotClipping`).
 */
export class ClipboardManager {
  private readonly watcher: ClipboardWatcher
  /** clipping id → bitmap hash of its blob, computed lazily. */
  private readonly bitmapCache = new Map<number, string | null>()

  constructor() {
    // Fresh DB check on every poll (hash column is UNIQUE/indexed): inserts made
    // outside this manager (screenshot module) are still recognized as known.
    this.watcher = new ClipboardWatcher({
      isKnownHash: (hash) => findClippingByHash(hash) !== null
    })
    this.watcher.on('change', (change) => void this.handleChange(change))
    this.watcher.on('duplicate', (hash) => this.handleDuplicate(hash))
    cleanOrphanBlobs()
  }

  start(): void {
    this.watcher.start()
  }

  stop(): void {
    this.watcher.stop()
  }

  isPaused(): boolean {
    return !this.watcher.isRunning()
  }

  setPaused(paused: boolean): void {
    if (paused) this.watcher.stop()
    else this.watcher.start()
  }

  private handleDuplicate(hash: string): void {
    if (touchClippingByHash(hash)) {
      broadcastClippingsChanged()
    }
  }

  /** Finds a recent blob clipping whose pixels match the captured image. */
  private findMatchingImageClipping(png: Buffer): { hash: string } | null {
    const target = bitmapHash(png)
    if (!target) return null
    for (const row of listRecentBlobClippings(50)) {
      let cached = this.bitmapCache.get(row.id)
      if (cached === undefined) {
        const blob = row.blobPath ? readBlobBuffer(row.blobPath) : null
        cached = blob ? bitmapHash(blob) : null
        this.bitmapCache.set(row.id, cached)
      }
      if (cached !== null && cached === target) return row
    }
    return null
  }

  private async handleChange(change: ClipboardChange): Promise<void> {
    const info = await getFrontmostAppInfo()
    const sourceApp = info.name
    const sourceIcon = info.appPath ? await getAppIconDataUrl(info.appPath) : null
    const fromPasswordManager = isPasswordManagerApp(sourceApp)
    const sensitive = change.concealed || fromPasswordManager

    if (sensitive && getSetting('ignorePasswords')) return

    const types = new Set<ClippingType>()
    if (change.text) {
      for (const type of classifyText(change.text)) types.add(type)
    }

    if (change.image) {
      types.add('image')

      // Dedup by pixel content: the same image may arrive with different bytes
      // (clipboard re-encoding) — e.g. the screenshot module's Copy already
      // inserted a `screenshot` clipping for these exact pixels.
      const match = this.findMatchingImageClipping(change.image.buffer)
      if (match) {
        if (touchClippingByHash(match.hash)) broadcastClippingsChanged()
        return
      }

      const blobPath = saveBlob(change.hash, change.image.buffer, 'png')
      const size = nativeImage.createFromBuffer(change.image.buffer).getSize()

      // If this same clipboard also had text that we already captured alone
      // moments ago (lazy pasteboard), upgrade that clipping instead of
      // inserting a second one.
      if (change.text) {
        const textOnly = findClippingByHash(hashContent(null, change.text))
        if (
          textOnly &&
          !textOnly.blobPath &&
          Date.now() - textOnly.createdAt < UPGRADE_WINDOW_MS
        ) {
          const upgraded = upgradeClippingWithImage(textOnly.id, blobPath)
          if (upgraded) {
            this.bitmapCache.set(upgraded.id, bitmapHash(change.image.buffer))
            broadcastClippingsChanged()
            return
          }
        }
      }

      const inserted = insertClipping({
        types: [...types],
        // Keep `content` light for image clippings — the payload lives in the blob.
        content: change.text ?? '',
        sourceApp,
        sourceIcon,
        hash: change.hash,
        sensitive,
        blobPath,
        contentPreview: change.text
          ? makeContentPreview(change.text)
          : `Image (${size.width} × ${size.height} px)`
      })
      if (inserted) {
        this.bitmapCache.set(inserted.id, bitmapHash(change.image.buffer))
        this.afterInsert()
      }
      return
    }

    // Text-only.
    const inserted = insertClipping({
      types: [...types],
      content: change.text ?? '',
      sourceApp,
      sourceIcon,
      hash: change.hash,
      sensitive,
      contentPreview: makeContentPreview(change.text ?? '')
    })
    if (inserted) this.afterInsert()
  }

  /** Public hook for the screenshot module: a saved/copied PNG becomes a clipping. */
  addScreenshotClipping(png: Buffer): Clipping | null {
    const hash = sha256(png)
    const blobPath = saveBlob(hash, png, 'png')
    const size = nativeImage.createFromBuffer(png).getSize()
    const inserted = insertClipping({
      types: ['screenshot', 'image'],
      content: '',
      sourceApp: SCREENSHOT_SOURCE_APP,
      hash,
      blobPath,
      contentPreview: `Screenshot (${size.width} × ${size.height} px)`
    })
    if (inserted) {
      this.bitmapCache.set(inserted.id, bitmapHash(png))
      this.afterInsert()
    }
    return inserted
  }

  private afterInsert(): void {
    this.applyEviction()
    broadcastClippingsChanged()
  }

  applyEviction(): void {
    const evicted = evictOverflow(getSetting('historyLimit'), getSetting('historyDays'))
    for (const clipping of evicted) {
      deleteBlob(clipping.blobPath)
      this.bitmapCache.delete(clipping.id)
    }
    if (evicted.length > 0) broadcastClippingsChanged()
  }

  /** Copies a clipping back to the clipboard, guarding against recapture. */
  async copyClipping(id: number, asPlainText = false): Promise<void> {
    const clipping = getClipping(id)
    if (!clipping) return

    const isImage = clipping.types.includes('image') || clipping.types.includes('screenshot')
    if (isImage && clipping.blobPath && !asPlainText) {
      const buffer = readBlobBuffer(clipping.blobPath)
      if (buffer) {
        // No suppressNext here: the system re-encodes the PNG, so the byte hash
        // never matches what we wrote. The manager's bitmap dedup recognizes the
        // pixels and just moves the clipping to the top (Pasta's restored-first).
        await clipboard.write([
          new ClipboardItem({ 'image/png': new Blob([new Uint8Array(buffer)], { type: 'image/png' }) })
        ])
        return
      }
    }

    const text = clipping.content || clipping.contentPreview || ''
    this.watcher.suppressText(text)
    await clipboard.writeText(text)
  }
}

let instance: ClipboardManager | null = null

/** Called once from the app entry point, after initDatabase(). */
export function initClipboardManager(): ClipboardManager {
  if (!instance) instance = new ClipboardManager()
  return instance
}

/**
 * Access point for other main-process modules (e.g. the screenshot module calls
 * `getClipboardManager().addScreenshotClipping(pngBuffer)` after save/copy).
 */
export function getClipboardManager(): ClipboardManager {
  if (!instance) throw new Error('clipboard manager not initialized — call initClipboardManager() first')
  return instance
}
