import Database from 'better-sqlite3'
import { app, nativeImage } from 'electron'
import { mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import type {
  AppFacet,
  Clipping,
  ClippingFilter,
  ClippingType,
  Collection,
  CollectionWithCount,
  NewClipping,
  TypeFacet
} from '../../shared/types'

let db: Database.Database | null = null

/**
 * Pixel-level hash of an image file. The system clipboard re-encodes images on
 * write/read, so byte-level PNG hashes are not stable; the decoded bitmap is.
 */
function bitmapHashOfFile(path: string): string | null {
  try {
    const image = nativeImage.createFromBuffer(readFileSync(path))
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

/** clipping id → bitmap hash of its blob (lazily computed, insert-time dedup). */
const insertBitmapCache = new Map<number, string | null>()

const SCHEMA_V1 = `
CREATE TABLE IF NOT EXISTS clippings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  types TEXT NOT NULL,
  content TEXT NOT NULL,
  source_app TEXT,
  source_icon TEXT,
  window_title TEXT,
  created_at INTEGER NOT NULL,
  favorite INTEGER NOT NULL DEFAULT 0,
  collection_id INTEGER REFERENCES collections(id),
  hash TEXT NOT NULL UNIQUE,
  sensitive INTEGER NOT NULL DEFAULT 0,
  blob_path TEXT,
  content_preview TEXT
);
CREATE TABLE IF NOT EXISTS collections (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_clippings_created_at ON clippings(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_clippings_favorite ON clippings(favorite);
CREATE INDEX IF NOT EXISTS idx_clippings_collection ON clippings(collection_id);
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`

interface ClippingRow {
  id: number
  types: string
  content: string
  source_app: string | null
  source_icon: string | null
  window_title: string | null
  created_at: number
  favorite: number
  collection_id: number | null
  hash: string
  sensitive: number
  blob_path: string | null
  content_preview: string | null
}

function rowToClipping(row: ClippingRow): Clipping {
  return {
    id: row.id,
    types: JSON.parse(row.types) as ClippingType[],
    content: row.content,
    sourceApp: row.source_app,
    sourceIcon: row.source_icon,
    windowTitle: row.window_title,
    createdAt: row.created_at,
    favorite: row.favorite === 1,
    collectionId: row.collection_id,
    hash: row.hash,
    sensitive: row.sensitive === 1,
    blobPath: row.blob_path,
    contentPreview: row.content_preview
  }
}

export function initDatabase(): Database.Database {
  if (db) return db

  const dir = app.getPath('userData')
  mkdirSync(dir, { recursive: true })
  db = new Database(join(dir, 'marpic.db'))
  db.pragma('journal_mode = WAL')

  const version = db.pragma('user_version', { simple: true }) as number
  if (version < 1) {
    // v0 scaffold tables may exist without the v1 columns; add what's missing.
    db.exec(SCHEMA_V1)
    const columns = db.prepare("PRAGMA table_info(clippings)").all() as { name: string }[]
    const names = new Set(columns.map((c) => c.name))
    if (!names.has('sensitive')) {
      db.exec('ALTER TABLE clippings ADD COLUMN sensitive INTEGER NOT NULL DEFAULT 0')
    }
    if (!names.has('blob_path')) {
      db.exec('ALTER TABLE clippings ADD COLUMN blob_path TEXT')
    }
    if (!names.has('content_preview')) {
      db.exec('ALTER TABLE clippings ADD COLUMN content_preview TEXT')
    }
    db.pragma('user_version = 1')
  }
  if (version < 2) {
    // v2: source app icon (small PNG data URL) on clippings.
    const columns = db.prepare('PRAGMA table_info(clippings)').all() as { name: string }[]
    if (!columns.some((c) => c.name === 'source_icon')) {
      db.exec('ALTER TABLE clippings ADD COLUMN source_icon TEXT')
    }
    db.pragma('user_version = 2')
  }
  if (version < 3) {
    // v3: icons captured before this version came from app.getFileIcon, which
    // returns the same generic document icon for every .app — drop them so
    // rows fall back to the initial-letter badge until recaptured.
    db.exec('UPDATE clippings SET source_icon = NULL')
    db.pragma('user_version = 3')
  }
  return db
}

export function getDb(): Database.Database {
  if (!db) throw new Error('database not initialized — call initDatabase() first')
  return db
}

export function insertClipping(clipping: NewClipping): Clipping | null {
  // Content-level dedup for image clippings: the same pixels may arrive with
  // different bytes (clipboard re-encoding, or a race between the watcher and
  // the screenshot module's Copy). Merges types into the existing row and moves
  // it to the top instead of creating a duplicate.
  if (clipping.blobPath) {
    const target = bitmapHashOfFile(clipping.blobPath)
    if (target) {
      for (const row of listRecentBlobClippings(50)) {
        let known = insertBitmapCache.get(row.id)
        if (known === undefined) {
          known = row.blobPath ? bitmapHashOfFile(row.blobPath) : null
          insertBitmapCache.set(row.id, known)
        }
        if (known !== null && known === target) {
          const existing = getClipping(row.id)
          if (!existing) continue
          const merged = [...new Set([...existing.types, ...clipping.types])]
          getDb()
            .prepare('UPDATE clippings SET types = ?, created_at = ? WHERE id = ?')
            .run(JSON.stringify(merged), Date.now(), row.id)
          return getClipping(row.id)
        }
      }
    }
  }

  const stmt = getDb().prepare(
    `INSERT OR IGNORE INTO clippings
       (types, content, source_app, source_icon, window_title, created_at, hash, sensitive, blob_path, content_preview)
     VALUES (@types, @content, @sourceApp, @sourceIcon, @windowTitle, @createdAt, @hash, @sensitive, @blobPath, @contentPreview)`
  )
  const result = stmt.run({
    types: JSON.stringify(clipping.types),
    content: clipping.content,
    sourceApp: clipping.sourceApp ?? null,
    sourceIcon: clipping.sourceIcon ?? null,
    windowTitle: clipping.windowTitle ?? null,
    createdAt: Date.now(),
    hash: clipping.hash,
    sensitive: clipping.sensitive ? 1 : 0,
    blobPath: clipping.blobPath ?? null,
    contentPreview: clipping.contentPreview ?? null
  })
  if (result.changes === 0) return null
  return getClipping(Number(result.lastInsertRowid))
}

/** Moves an existing clipping (matched by hash) to the top of the history. */
export function touchClippingByHash(hash: string): Clipping | null {
  const row = getDb().prepare('SELECT id FROM clippings WHERE hash = ?').get(hash) as
    | { id: number }
    | undefined
  if (!row) return null
  getDb().prepare('UPDATE clippings SET created_at = ? WHERE id = ?').run(Date.now(), row.id)
  return getClipping(row.id)
}

export function findClippingByHash(hash: string): Clipping | null {
  const row = getDb().prepare('SELECT * FROM clippings WHERE hash = ?').get(hash) as
    | ClippingRow
    | undefined
  return row ? rowToClipping(row) : null
}

export function listRecentHashes(limit = 50): string[] {
  const rows = getDb()
    .prepare('SELECT hash FROM clippings ORDER BY created_at DESC LIMIT ?')
    .all(limit) as { hash: string }[]
  return rows.map((r) => r.hash)
}

/** Recent clippings that carry a blob (images/screenshots) — for bitmap dedup. */
export function listRecentBlobClippings(limit = 50): Pick<Clipping, 'id' | 'hash' | 'blobPath'>[] {
  const rows = getDb()
    .prepare(
      `SELECT id, hash, blob_path FROM clippings
       WHERE blob_path IS NOT NULL ORDER BY created_at DESC LIMIT ?`
    )
    .all(limit) as { id: number; hash: string; blob_path: string }[]
  return rows.map((r) => ({ id: r.id, hash: r.hash, blobPath: r.blob_path }))
}

/**
 * Upgrades a recent text-only clipping with an image payload (browser copy that
 * exposed text first and the image on a later poll) instead of inserting a
 * second clipping.
 */
export function upgradeClippingWithImage(id: number, blobPath: string): Clipping | null {
  const row = getClipping(id)
  if (!row) return null
  const types = [...new Set([...row.types, 'image' as const])]
  getDb()
    .prepare('UPDATE clippings SET types = ?, blob_path = ?, created_at = ? WHERE id = ?')
    .run(JSON.stringify(types), blobPath, Date.now(), id)
  return getClipping(id)
}

export function getClipping(id: number): Clipping | null {
  const row = getDb().prepare('SELECT * FROM clippings WHERE id = ?').get(id) as
    | ClippingRow
    | undefined
  return row ? rowToClipping(row) : null
}

export function listClippings(limit = 500): Clipping[] {
  return listClippingsFiltered({ limit })
}

export function listClippingsFiltered(filter: ClippingFilter = {}): Clipping[] {
  const where: string[] = []
  const params: unknown[] = []

  if (filter.favoritesOnly) {
    where.push('favorite = 1')
  }
  if (filter.sourceApp) {
    where.push('source_app = ?')
    params.push(filter.sourceApp)
  }
  if (filter.type === 'sensitive') {
    where.push('sensitive = 1')
  } else if (filter.type) {
    where.push("EXISTS (SELECT 1 FROM json_each(clippings.types) WHERE json_each.value = ?)")
    params.push(filter.type)
  }
  if (filter.collectionId != null) {
    where.push('collection_id = ?')
    params.push(filter.collectionId)
  }
  if (filter.from != null) {
    where.push('created_at >= ?')
    params.push(filter.from)
  }
  if (filter.to != null) {
    where.push('created_at <= ?')
    params.push(filter.to)
  }

  const limit = filter.limit ?? 500
  const sql = `SELECT * FROM clippings
    ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
    ORDER BY created_at DESC LIMIT ?`
  const rows = getDb().prepare(sql).all(...params, limit) as ClippingRow[]
  return rows.map(rowToClipping)
}

const TYPE_SYNONYMS: Record<string, ClippingType | 'sensitive'> = {}
for (const word of ['photo', 'picture', 'image', 'graphic']) TYPE_SYNONYMS[word] = 'image'
for (const word of ['password', 'secret', 'private']) TYPE_SYNONYMS[word] = 'sensitive'
for (const word of ['url', 'link', 'web', 'website']) TYPE_SYNONYMS[word] = 'url'
for (const word of ['color', 'colour']) TYPE_SYNONYMS[word] = 'color'
for (const word of ['mail', 'email']) TYPE_SYNONYMS[word] = 'email'
for (const word of ['file', 'folder']) TYPE_SYNONYMS[word] = 'file'
for (const word of ['screenshot', 'screen', 'shot']) TYPE_SYNONYMS[word] = 'screenshot'

export function searchClippings(query: string, limit = 200): Clipping[] {
  const trimmed = query.trim()
  if (!trimmed) return listClippingsFiltered({ limit })

  const like = `%${trimmed}%`
  const synonymType = TYPE_SYNONYMS[trimmed.toLowerCase()]

  let sql = `SELECT * FROM clippings
    WHERE content LIKE ? OR content_preview LIKE ? OR source_app LIKE ? OR window_title LIKE ?`
  const params: unknown[] = [like, like, like, like]

  if (synonymType === 'sensitive') {
    sql += ' OR sensitive = 1'
  } else if (synonymType) {
    sql += " OR EXISTS (SELECT 1 FROM json_each(clippings.types) WHERE json_each.value = ?)"
    params.push(synonymType)
  }
  sql += ' ORDER BY created_at DESC LIMIT ?'
  params.push(limit)

  const rows = getDb().prepare(sql).all(...params) as ClippingRow[]
  return rows.map(rowToClipping)
}

export function deleteClipping(id: number): Clipping | null {
  const clipping = getClipping(id)
  if (!clipping) return null
  getDb().prepare('DELETE FROM clippings WHERE id = ?').run(id)
  return clipping
}

export function toggleFavorite(id: number): Clipping | null {
  getDb()
    .prepare('UPDATE clippings SET favorite = CASE favorite WHEN 1 THEN 0 ELSE 1 END WHERE id = ?')
    .run(id)
  return getClipping(id)
}

export function assignToCollection(clippingId: number, collectionId: number | null): void {
  getDb()
    .prepare('UPDATE clippings SET collection_id = ? WHERE id = ?')
    .run(collectionId, clippingId)
}

/** Deletes all clippings; returns the deleted rows so callers can clean blobs. */
export function clearHistory(): Clipping[] {
  const rows = getDb().prepare('SELECT * FROM clippings').all() as ClippingRow[]
  getDb().prepare('DELETE FROM clippings').run()
  return rows.map(rowToClipping)
}

/**
 * Evicts old non-favorite clippings beyond the capacity settings.
 * Returns the evicted clippings so callers can remove their blobs.
 */
export function evictOverflow(limit: number, days: number): Clipping[] {
  const evicted: Clipping[] = []

  if (days > 0) {
    const cutoff = Date.now() - days * 24 * 60 * 60 * 1000
    const rows = getDb()
      .prepare('SELECT * FROM clippings WHERE created_at < ?')
      .all(cutoff) as ClippingRow[]
    if (rows.length > 0) {
      getDb().prepare('DELETE FROM clippings WHERE created_at < ?').run(cutoff)
      evicted.push(...rows.map(rowToClipping))
    }
  }

  if (limit > 0) {
    const rows = getDb()
      .prepare(
        `SELECT * FROM clippings WHERE favorite = 0 AND id NOT IN (
           SELECT id FROM clippings WHERE favorite = 0 ORDER BY created_at DESC LIMIT ?
         )`
      )
      .all(limit) as ClippingRow[]
    if (rows.length > 0) {
      const ids = rows.map((r) => r.id)
      getDb()
        .prepare(`DELETE FROM clippings WHERE id IN (${ids.map(() => '?').join(',')})`)
        .run(...ids)
      evicted.push(...rows.map(rowToClipping))
    }
  }

  return evicted
}

/** Returns every blob path still referenced by the database (for orphan cleanup). */
export function listReferencedBlobPaths(): string[] {
  const rows = getDb()
    .prepare('SELECT blob_path FROM clippings WHERE blob_path IS NOT NULL')
    .all() as { blob_path: string }[]
  return rows.map((r) => r.blob_path)
}

export function listSourceApps(): AppFacet[] {
  const rows = getDb()
    .prepare(
      `SELECT source_app AS name, MAX(source_icon) AS icon, COUNT(*) AS count FROM clippings
       WHERE source_app IS NOT NULL GROUP BY source_app ORDER BY count DESC, name`
    )
    .all() as { name: string; icon: string | null; count: number }[]
  return rows
}

export function listTypeFacets(): TypeFacet[] {
  const rows = getDb()
    .prepare(
      `SELECT json_each.value AS type, COUNT(*) AS count
       FROM clippings, json_each(clippings.types)
       GROUP BY json_each.value ORDER BY count DESC`
    )
    .all() as { type: ClippingType; count: number }[]
  const sensitive = getDb()
    .prepare('SELECT COUNT(*) AS count FROM clippings WHERE sensitive = 1')
    .get() as { count: number }
  const facets: TypeFacet[] = rows.map((r) => ({ type: r.type, count: r.count }))
  if (sensitive.count > 0) {
    facets.push({ type: 'sensitive', count: sensitive.count })
  }
  return facets
}

export function listCollections(): Collection[] {
  const rows = getDb()
    .prepare('SELECT id, name, created_at FROM collections ORDER BY name')
    .all() as { id: number; name: string; created_at: number }[]
  return rows.map((row) => ({ id: row.id, name: row.name, createdAt: row.created_at }))
}

export function listCollectionsWithCounts(): CollectionWithCount[] {
  const rows = getDb()
    .prepare(
      `SELECT c.id, c.name, c.created_at,
              (SELECT COUNT(*) FROM clippings WHERE collection_id = c.id) AS count
       FROM collections c ORDER BY c.name`
    )
    .all() as { id: number; name: string; created_at: number; count: number }[]
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    createdAt: row.created_at,
    count: row.count
  }))
}

export function createCollection(name: string): Collection {
  const result = getDb()
    .prepare('INSERT INTO collections (name, created_at) VALUES (?, ?)')
    .run(name.trim() || 'Untitled', Date.now())
  return { id: Number(result.lastInsertRowid), name: name.trim() || 'Untitled', createdAt: Date.now() }
}

export function renameCollection(id: number, name: string): void {
  getDb().prepare('UPDATE collections SET name = ? WHERE id = ?').run(name.trim() || 'Untitled', id)
}

export function deleteCollection(id: number): void {
  getDb().prepare('UPDATE clippings SET collection_id = NULL WHERE collection_id = ?').run(id)
  getDb().prepare('DELETE FROM collections WHERE id = ?').run(id)
}

export function closeDatabase(): void {
  db?.close()
  db = null
}
