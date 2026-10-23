import { globalShortcut } from 'electron'
import type { ShortcutConfig } from '../shared/types'
import { defaultShortcuts } from '../shared/shortcuts'

export type { ShortcutConfig }
export { defaultShortcuts }

export interface ShortcutActions {
  toggleHistory: () => void
  startScreenshot: () => void
  startWindowShot: () => void
}

let registeredActions: ShortcutActions | null = null

export function registerShortcuts(
  actions: ShortcutActions,
  config: ShortcutConfig = defaultShortcuts()
): boolean {
  registeredActions = actions
  globalShortcut.unregisterAll()

  const okHistory = globalShortcut.register(config.historyPanel, actions.toggleHistory)
  if (!okHistory) {
    console.warn(`[shortcuts] failed to register: ${config.historyPanel}`)
  }

  const okScreenshot = globalShortcut.register(config.screenshot, actions.startScreenshot)
  if (!okScreenshot) {
    console.warn(`[shortcuts] failed to register: ${config.screenshot}`)
  }

  const okWindowShot = globalShortcut.register(config.windowShot, actions.startWindowShot)
  if (!okWindowShot) {
    console.warn(`[shortcuts] failed to register: ${config.windowShot}`)
  }

  return okHistory && okScreenshot && okWindowShot
}

// Re-registers with the actions captured at startup (Preferences edits the
// accelerators at runtime).
export function reregisterShortcuts(config: ShortcutConfig): boolean {
  if (!registeredActions) return false
  return registerShortcuts(registeredActions, config)
}

export function unregisterShortcuts(): void {
  globalShortcut.unregisterAll()
}
