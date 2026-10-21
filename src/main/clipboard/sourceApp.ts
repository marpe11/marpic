import { app } from 'electron'
import { execFile } from 'node:child_process'

const CACHE_TTL_MS = 3000
const EXEC_TIMEOUT_MS = 1500
const ICON_SIZE = 32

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

export interface FrontmostAppInfo {
  name: string | null
  appPath: string | null
  bundleId: string | null
}

const EMPTY_INFO: FrontmostAppInfo = { name: null, appPath: null, bundleId: null }

let cached: { info: FrontmostAppInfo; at: number } | null = null
let pending: Promise<FrontmostAppInfo> | null = null
const iconCache = new Map<string, string | null>()

function run(command: string, args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(command, args, { timeout: EXEC_TIMEOUT_MS }, (error, stdout) => {
      if (error) reject(error)
      else resolve(stdout)
    })
  })
}

// NSWorkspace via JXA does not require Accessibility permission (unlike some
// System Events queries) and gives name + bundleURL + bundleId in one call.
const FRONTMOST_JXA = `
ObjC.import('AppKit');
const out = { name: null, path: null, bundle: null };
try {
  const a = $.NSWorkspace.sharedWorkspace.frontmostApplication;
  try { out.name = a.localizedName.js } catch (e) {}
  try { out.path = a.bundleURL.path.js } catch (e) {}
  try { out.bundle = a.bundleIdentifier.js } catch (e) {}
} catch (e) {}
JSON.stringify(out);
`

async function detectFrontmostApp(): Promise<FrontmostAppInfo> {
  try {
    if (process.platform === 'darwin') {
      const raw = (await run('osascript', ['-l', 'JavaScript', '-e', FRONTMOST_JXA])).trim()
      const parsed = JSON.parse(raw) as FrontmostAppInfo
      // Menu-bar agents may have no bundleURL; fall back to System Events
      // (POSIX path of the process file) for the app path.
      if (!parsed.appPath) {
        try {
          const posix = (
            await run('osascript', [
              '-e',
              'tell application "System Events" to get POSIX path of (file of first process whose frontmost is true)'
            ])
          ).trim()
          if (posix.startsWith('/')) parsed.appPath = posix
        } catch {
          // keep null
        }
      }
      return parsed
    }
    if (process.platform === 'linux') {
      const root = await run('xprop', ['-root', '_NET_ACTIVE_WINDOW'])
      const match = root.match(/window id # (0x[0-9a-f]+)/i)
      if (!match) return EMPTY_INFO
      const wmClass = await run('xprop', ['-id', match[1], 'WM_CLASS'])
      const classMatch = wmClass.match(/=\s*"[^"]*",\s*"([^"]+)"/) ?? wmClass.match(/"([^"]+)"/)
      return { name: classMatch ? classMatch[1] : null, appPath: null, bundleId: null }
    }
    // Windows: no dependency-free frontmost-app API; stubbed to null.
    return EMPTY_INFO
  } catch {
    return EMPTY_INFO
  }
}

/** Frontmost app at copy time, cached for a few seconds. Fails silently to nulls. */
export function getFrontmostAppInfo(): Promise<FrontmostAppInfo> {
  const now = Date.now()
  if (cached && now - cached.at < CACHE_TTL_MS) {
    return Promise.resolve(cached.info)
  }
  if (!pending) {
    pending = detectFrontmostApp()
      .then((info) => {
        cached = { info, at: Date.now() }
        return info
      })
      .finally(() => {
        pending = null
      })
  }
  return pending
}

/** Back-compat wrapper used where only the name matters. */
export async function getFrontmostApp(): Promise<string | null> {
  return (await getFrontmostAppInfo()).name
}

/**
 * 32×32 PNG data URL of an app's icon via Electron's `app.getFileIcon`.
 * Cached per path; fails silently to null (Linux/Windows paths are null anyway).
 */
export async function getAppIconDataUrl(appPath: string): Promise<string | null> {
  const hit = iconCache.get(appPath)
  if (hit !== undefined) return hit
  let result: string | null = null
  try {
    const icon = await app.getFileIcon(appPath, { size: 'normal' })
    if (!icon.isEmpty()) {
      const png = icon.resize({ width: ICON_SIZE, height: ICON_SIZE }).toPNG()
      result = `data:image/png;base64,${png.toString('base64')}`
    }
  } catch {
    // keep null
  }
  iconCache.set(appPath, result)
  return result
}

export function isPasswordManagerApp(appName: string | null): boolean {
  if (!appName) return false
  const lower = appName.toLowerCase()
  return PASSWORD_APP_NAMES.some((name) => lower === name || lower.includes(name))
}
