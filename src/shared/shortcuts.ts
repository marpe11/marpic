import type { ShortcutConfig } from './types'

// Read the platform without a hard `process` reference: this file is shared
// with the renderer bundle, which has no Node types.
function currentPlatform(): string {
  return (globalThis as { process?: { platform?: string } }).process?.platform ?? ''
}

// Pure (no electron imports) so both the main process and the settings
// defaults can build the platform-aware default accelerators.
export function defaultShortcuts(): ShortcutConfig {
  const isMac = currentPlatform() === 'darwin'
  return {
    historyPanel: 'CommandOrControl+Alt+V',
    screenshot: isMac ? 'Command+Shift+9' : 'PrintScreen',
    // macOS: ⌘⇧8 sits next to the system ⌘⇧3/4/5 captures. Windows/Linux:
    // Alt+PrintScreen is the classic "capture active window" combo.
    windowShot: isMac ? 'Command+Shift+8' : 'Alt+PrintScreen'
  }
}
