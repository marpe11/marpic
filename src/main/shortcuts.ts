import { globalShortcut } from 'electron'

export interface ShortcutActions {
  toggleHistory: () => void
  startScreenshot: () => void
}

export interface ShortcutConfig {
  historyPanel: string
  screenshot: string
}

export function defaultShortcuts(): ShortcutConfig {
  return {
    historyPanel: 'CommandOrControl+Alt+V',
    screenshot: process.platform === 'darwin' ? 'Command+Shift+9' : 'PrintScreen'
  }
}

// Kept so Preferences can re-register accelerators at runtime.
export function registerShortcuts(
  actions: ShortcutActions,
  config: ShortcutConfig = defaultShortcuts()
): boolean {
  globalShortcut.unregisterAll()

  const okHistory = globalShortcut.register(config.historyPanel, actions.toggleHistory)
  if (!okHistory) {
    console.warn(`[shortcuts] failed to register: ${config.historyPanel}`)
  }

  const okScreenshot = globalShortcut.register(config.screenshot, actions.startScreenshot)
  if (!okScreenshot) {
    console.warn(`[shortcuts] failed to register: ${config.screenshot}`)
  }

  return okHistory && okScreenshot
}

export function unregisterShortcuts(): void {
  globalShortcut.unregisterAll()
}
