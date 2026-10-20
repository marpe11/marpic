import Database from 'better-sqlite3'
import { app } from 'electron'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import type { Clipping, Collection, ClippingType, NewClipping } from '../../shared/types'

let db: Database.Database | null = null

const SCHEMA = `
CREATE TABLE IF NOT EXISTS clippings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  types TEXT NOT NULL,
  content TEXT NOT NULL,
  source_app TEXT,
  source_icon BLOB,
  window_title TEXT,
  created_at INTEGER NOT NULL,
  favorite INTEGER NOT NULL DEFAULT 0,
  collection_id INTEGER REFERENCES collections(id),
  hash TEXT NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS collections (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_clippings_created_at ON clippings(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_clippings_favorite ON clippings(favorite);
CREATE INDEX IF NOT EXISTS idx_clippings_collection ON clippings(collection_id);
`

interface ClippingRow {
  id: number
  types: string
  content: string
  source_app: string | null
  window_title: string | null
  created_at: number
  favorite: number
  collection_id: number | null
  hash: string
}

function rowToClipping(row: ClippingRow): Clipping {
  return {
    id: row.id,
    types: JSON.parse(row.types) as ClippingType[],
    content: row.content,
    sourceApp: row.source_app,
    windowTitle: row.window_title,
    createdAt: row.created_at,
    favorite: row.favorite === 1,
    collectionId: row.collection_id,
    hash: row.hash
  }
}

export function initDatabase(): Database.Database {
  if (db) return db

  const dir = app.getPath('userData')
  mkdirSync(dir, { recursive: true })
  db = new Database(join(dir, 'marpic.db'))
  db.pragma('journal_mode = WAL')
  db.exec(SCHEMA)
  return db
}

function getDb(): Database.Database {
  if (!db) throw new Error('database not initialized — call initDatabase() first')
  return db
}

export function insertClipping(clipping: NewClipping): Clipping | null {
  const stmt = getDb().prepare(
    `INSERT OR IGNORE INTO clippings (types, content, source_app, window_title, created_at, hash)
     VALUES (@types, @content, @sourceApp, @windowTitle, @createdAt, @hash)`
  )
  const result = stmt.run({
    types: JSON.stringify(clipping.types),
    content: clipping.content,
    sourceApp: clipping.sourceApp ?? null,
    windowTitle: clipping.windowTitle ?? null,
    createdAt: Date.now(),
    hash: clipping.hash
  })
  if (result.changes === 0) return null
  return getClipping(Number(result.lastInsertRowid))
}

export function getClipping(id: number): Clipping | null {
  const row = getDb().prepare('SELECT * FROM clippings WHERE id = ?').get(id) as
    | ClippingRow
    | undefined
  return row ? rowToClipping(row) : null
}

export function listClippings(limit = 500): Clipping[] {
  const rows = getDb()
    .prepare('SELECT * FROM clippings ORDER BY created_at DESC LIMIT ?')
    .all(limit) as ClippingRow[]
  return rows.map(rowToClipping)
}

export function searchClippings(query: string, limit = 200): Clipping[] {
  const like = `%${query}%`
  const rows = getDb()
    .prepare(
      `SELECT * FROM clippings
       WHERE content LIKE ? OR source_app LIKE ? OR window_title LIKE ?
       ORDER BY created_at DESC LIMIT ?`
    )
    .all(like, like, like, limit) as ClippingRow[]
  return rows.map(rowToClipping)
}

export function deleteClipping(id: number): void {
  getDb().prepare('DELETE FROM clippings WHERE id = ?').run(id)
}

export function toggleFavorite(id: number): Clipping | null {
  getDb()
    .prepare('UPDATE clippings SET favorite = CASE favorite WHEN 1 THEN 0 ELSE 1 END WHERE id = ?')
    .run(id)
  return getClipping(id)
}

export function clearHistory(): void {
  getDb().prepare('DELETE FROM clippings').run()
}

export function listCollections(): Collection[] {
  const rows = getDb()
    .prepare('SELECT id, name, created_at FROM collections ORDER BY name')
    .all() as { id: number; name: string; created_at: number }[]
  return rows.map((row) => ({ id: row.id, name: row.name, createdAt: row.created_at }))
}

export function closeDatabase(): void {
  db?.close()
  db = null
}
