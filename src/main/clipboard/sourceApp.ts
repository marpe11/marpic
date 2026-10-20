import { execFile } from 'node:child_process'

const CACHE_TTL_MS = 3000
const EXEC_TIMEOUT_MS = 800

// Pasta RE §2.3: password manager app names (translated from the bundle-ID list,
// since Electron's W3C clipboard API gives us process names, not bundle IDs).
const PASSWORD_APP_NAMES = [
  '1password',
  'keychain access',
  'dashlane',
  'lastpass',
  'enpass',
  'strongbox',
  'macpass',
  'secrets',
  'safeincloud',
  'bitwarden',
  'keepassxc',
  'passwords'
]

let cached: { app: string | null; at: number } | null = null
let pending: Promise<string | null> | null = null

function run(command: string, args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(command, args, { timeout: EXEC_TIMEOUT_MS }, (error, stdout) => {
      if (error) reject(error)
      else resolve(stdout)
    })
  })
}

async function detectFrontmostApp(): Promise<string | null> {
  try {
    if (process.platform === 'darwin') {
      const out = await run('osascript', [
        '-e',
        'tell application "System Events" to get name of first process whose frontmost is true'
      ])
      const name = out.trim()
      return name.length > 0 ? name : null
    }
    if (process.platform === 'linux') {
      const root = await run('xprop', ['-root', '_NET_ACTIVE_WINDOW'])
      const match = root.match(/window id # (0x[0-9a-f]+)/i)
      if (!match) return null
      const wmClass = await run('xprop', ['-id', match[1], 'WM_CLASS'])
      const classMatch = wmClass.match(/=\s*"[^"]*",\s*"([^"]+)"/) ?? wmClass.match(/"([^"]+)"/)
      return classMatch ? classMatch[1] : null
    }
    // Windows: no dependency-free frontmost-app API; stubbed to null.
    return null
  } catch {
    return null
  }
}

/** Frontmost app name at copy time, cached for a few seconds. Fails silently to null. */
export function getFrontmostApp(): Promise<string | null> {
  const now = Date.now()
  if (cached && now - cached.at < CACHE_TTL_MS) {
    return Promise.resolve(cached.app)
  }
  if (!pending) {
    pending = detectFrontmostApp()
      .then((app) => {
        cached = { app, at: Date.now() }
        return app
      })
      .finally(() => {
        pending = null
      })
  }
  return pending
}

export function isPasswordManagerApp(appName: string | null): boolean {
  if (!appName) return false
  const lower = appName.toLowerCase()
  return PASSWORD_APP_NAMES.some((name) => lower === name || lower.includes(name))
}
