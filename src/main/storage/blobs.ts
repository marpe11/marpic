import { app } from 'electron'
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { listReferencedBlobPaths } from './db'

function blobsDir(): string {
  const dir = join(app.getPath('userData'), 'blobs')
  mkdirSync(dir, { recursive: true })
  return dir
}

/** Writes a binary payload to `userData/blobs/<hash>.<ext>`; returns the absolute path. */
export function saveBlob(hash: string, data: Buffer, ext = 'png'): string {
  const path = join(blobsDir(), `${hash}.${ext}`)
  writeFileSync(path, data)
  return path
}

/** Reads a blob back as a data URL for renderer consumption. */
export function readBlobAsDataUrl(blobPath: string): string | null {
  try {
    const resolved = join(blobsDir(), basename(blobPath))
    const buffer = readFileSync(resolved)
    const ext = basename(blobPath).split('.').pop() ?? 'png'
    const mime =
      ext === 'png'
        ? 'image/png'
        : ext === 'jpg' || ext === 'jpeg'
          ? 'image/jpeg'
          : 'application/octet-stream'
    return `data:${mime};base64,${buffer.toString('base64')}`
  } catch {
    return null
  }
}

export function readBlobBuffer(blobPath: string): Buffer | null {
  try {
    return readFileSync(join(blobsDir(), basename(blobPath)))
  } catch {
    return null
  }
}

export function deleteBlob(blobPath: string | null): void {
  if (!blobPath) return
  try {
    rmSync(join(blobsDir(), basename(blobPath)), { force: true })
  } catch {
    // best effort
  }
}

/** Removes blob files no longer referenced by any clipping. Call on boot. */
export function cleanOrphanBlobs(): void {
  try {
    const referenced = new Set(listReferencedBlobPaths().map((p) => basename(p)))
    for (const file of readdirSync(blobsDir())) {
      if (!referenced.has(file)) {
        rmSync(join(blobsDir(), file), { force: true })
      }
    }
  } catch (error) {
    console.error('[blobs] orphan cleanup failed:', error)
  }
}
