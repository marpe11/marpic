import { app } from 'electron'

/**
 * Applies the "launch at login" preference at the OS level.
 * - macOS: Login Items (via setLoginItemSettings).
 * - Windows: Run registry key pointing at the packaged exe.
 * No-op in dev, where it would register the bare electron.exe instead.
 */
export function applyLaunchAtLogin(enabled: boolean): void {
  if (!app.isPackaged) return
  app.setLoginItemSettings({ openAtLogin: enabled })
}
