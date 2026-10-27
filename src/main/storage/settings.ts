import type { MarpicSettings } from '../../shared/types'
import { defaultShortcuts } from '../../shared/shortcuts'
import { getDb } from './db'

const DEFAULTS: MarpicSettings = {
  historyLimit: 500,
  historyDays: 0,
  ignorePasswords: false,
  playCopiedSound: false,
  gridRows: 3,
  gridColumns: 3,
  defaultAction: 'copy',
  pinned: false,
  launchAtLogin: false,
  shortcuts: defaultShortcuts()
}

export function defaultSettings(): MarpicSettings {
  return { ...DEFAULTS }
}

export function getSetting<K extends keyof MarpicSettings>(key: K): MarpicSettings[K] {
  const row = getDb().prepare('SELECT value FROM settings WHERE key = ?').get(key) as
    | { value: string }
    | undefined
  if (!row) return DEFAULTS[key]
  try {
    return JSON.parse(row.value) as MarpicSettings[K]
  } catch {
    return DEFAULTS[key]
  }
}

export function setSetting<K extends keyof MarpicSettings>(key: K, value: MarpicSettings[K]): void {
  getDb()
    .prepare(
      'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
    )
    .run(key, JSON.stringify(value))
}

export function getAllSettings(): MarpicSettings {
  const result = { ...DEFAULTS }
  for (const key of Object.keys(DEFAULTS) as (keyof MarpicSettings)[]) {
    const row = getDb().prepare('SELECT value FROM settings WHERE key = ?').get(key) as
      | { value: string }
      | undefined
    if (row) {
      try {
        ;(result as Record<string, unknown>)[key] = JSON.parse(row.value)
      } catch {
        // keep default
      }
    }
  }
  return result
}
