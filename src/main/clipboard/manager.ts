import { clipboard, ClipboardItem, nativeImage } from 'electron'
import { createHash } from 'node:crypto'
import type { Clipping } from '../../shared/types'
import { classifyText, makeContentPreview } from './classifier'
import { getAppIconDataUrl, getFrontmostAppInfo, isPasswordManagerApp } from './sourceApp'
import { ClipboardWatcher } from './watcher'
import { cleanOrphanBlobs, deleteBlob, readBlobBuffer, saveBlob } from '../storage/blobs'
import {
  evictOverflow,
  getClipping,
  insertClipping,
  listRecentHashes,
  touchClippingByHash
} from '../storage/db'
import { getSetting } from '../storage/settings'
import { broadcastClippingsChanged } from '../windows/historyWindow'

const RECENT_HASH_WINDOW = 50

export const SCREENSHOT_SOURCE_APP = 'Screenshot'

function sha256(data: string | Buffer): string {
  return createHash('sha256').update(data).digest('hex')
}

/**
 * Coordinates capture: watcher events → classification → source-app/sensitive
 * detection → storage, plus writes back to the clipboard with an auto-restore
 * guard. Also the entry point for the screenshot module (`addScreenshotClipping`).
 */
export class ClipboardManager {
  private readonly watcher: ClipboardWatcher
  private recentHashes: string[] = []

  constructor() {
    this.recentHashes = listRecentHashes(RECENT_HASH_WINDOW)
    this.watcher = new ClipboardWatcher({
      isRecentHash: (hash) => this.recentHashes.includes(hash)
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

  private rememberHash(hash: string): void {
    this.recentHashes = [hash, ...this.recentHashes.filter((h) => h !== hash)].slice(
      0,
      RECENT_HASH_WINDOW
    )
  }

  private handleDuplicate(hash: string): void {
    this.rememberHash(hash)
    if (touchClippingByHash(hash)) {
      broadcastClippingsChanged()
    }
  }

  private async handleChange(
    change: import('./watcher').ClipboardChange
  ): Promise<void> {
    const info = await getFrontmostAppInfo()
    const sourceApp = info.name
    const sourceIcon = info.appPath ? await getAppIconDataUrl(info.appPath) : null
    const fromPasswordManager = isPasswordManagerApp(sourceApp)
    const sensitive = change.concealed || fromPasswordManager

    if (sensitive && getSetting('ignorePasswords')) return

    if (change.kind === 'image') {
      const blobPath = saveBlob(change.hash, change.buffer, 'png')
      const size = nativeImage.createFromBuffer(change.buffer).getSize()
      const inserted = insertClipping({
        types: ['image'],
        // Keep `content` light for image clippings — the payload lives in the blob.
        content: '',
        sourceApp,
        sourceIcon,
        hash: change.hash,
        sensitive,
        blobPath,
        contentPreview: `Image (${size.width} × ${size.height} px)`
      })
      if (inserted) this.afterInsert(inserted)
      return
    }

    const types = classifyText(change.text)
    const inserted = insertClipping({
      types,
      content: change.text,
      sourceApp,
      sourceIcon,
      hash: change.hash,
      sensitive,
      contentPreview: makeContentPreview(change.text)
    })
    if (inserted) this.afterInsert(inserted)
  }

  /** Public hook for the screenshot module: a saved/copied PNG becomes a clipping. */
  addScreenshotClipping(png: Buffer): Clipping | null {
    const hash = sha256(png)
    const blobPath = saveBlob(hash, png, 'png')
    const size = nativeImage.createFromBuffer(png).getSize()
    const inserted = insertClipping({
      types: ['screenshot', 'image'],
      content: blobPath,
      sourceApp: SCREENSHOT_SOURCE_APP,
      hash,
      blobPath,
      contentPreview: `Screenshot (${size.width} × ${size.height} px)`
    })
    if (inserted) this.afterInsert(inserted)
    return inserted
  }

  private afterInsert(clipping: Clipping): void {
    this.rememberHash(clipping.hash)
    this.applyEviction()
    broadcastClippingsChanged()
  }

  applyEviction(): void {
    const evicted = evictOverflow(getSetting('historyLimit'), getSetting('historyDays'))
    for (const clipping of evicted) {
      deleteBlob(clipping.blobPath)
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
        this.watcher.suppressNext(sha256(buffer))
        await clipboard.write([
          new ClipboardItem({ 'image/png': new Blob([new Uint8Array(buffer)], { type: 'image/png' }) })
        ])
        return
      }
    }

    const text = clipping.content || clipping.contentPreview || ''
    this.watcher.suppressContent(text)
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
