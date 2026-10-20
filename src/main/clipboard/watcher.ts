import { clipboard } from 'electron'
import { createHash } from 'node:crypto'
import { EventEmitter } from 'node:events'
import type { ClippingType } from '../../shared/types'

export interface ClipboardChange {
  types: ClippingType[]
  content: string
  hash: string
}

export interface ClipboardWatcherEvents {
  change: (change: ClipboardChange) => void
}

export declare interface ClipboardWatcher {
  on<K extends keyof ClipboardWatcherEvents>(
    event: K,
    listener: ClipboardWatcherEvents[K]
  ): this
  emit<K extends keyof ClipboardWatcherEvents>(
    event: K,
    ...args: Parameters<ClipboardWatcherEvents[K]>
  ): boolean
}

const POLL_INTERVAL_MS = 500

/**
 * Polls the system clipboard and emits `change` when the content hash differs.
 * No type classification yet — that lands in the classifier module (see SPEC §2.2).
 */
export class ClipboardWatcher extends EventEmitter {
  private timer: NodeJS.Timeout | null = null
  private lastHash: string | null = null
  private running = false
  private polling = false

  start(): void {
    if (this.running) return
    this.running = true
    this.lastHash = null
    this.timer = setInterval(() => void this.poll(), POLL_INTERVAL_MS)
  }

  stop(): void {
    this.running = false
    if (this.timer) {
      clearInterval(this.timer)
      this.timer = null
    }
  }

  isRunning(): boolean {
    return this.running
  }

  private async poll(): Promise<void> {
    if (this.polling) return
    this.polling = true
    try {
      if (await clipboard.has('image/png')) {
        const items = await clipboard.read()
        for (const item of items) {
          const imageType = item.types.find((type) => type.startsWith('image/'))
          if (!imageType) continue
          const payload = await item.getType(imageType)
          if (payload instanceof Blob) {
            const buffer = Buffer.from(await payload.arrayBuffer())
            const hash = createHash('sha256').update(buffer).digest('hex')
            this.maybeEmit(['image'], `data:${imageType};base64,${buffer.toString('base64')}`, hash)
            return
          }
        }
      }

      const text = await clipboard.readText()
      if (text && text.trim().length > 0) {
        this.maybeEmit(['text'], text, createHash('sha256').update(text).digest('hex'))
      }
    } catch (error) {
      console.error('[clipboard] poll failed:', error)
    } finally {
      this.polling = false
    }
  }

  private maybeEmit(types: ClippingType[], content: string, hash: string): void {
    if (hash === this.lastHash) return
    this.lastHash = hash
    this.emit('change', { types, content, hash })
  }
}
