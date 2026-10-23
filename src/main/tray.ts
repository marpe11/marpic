import { app, dialog, Menu, nativeImage, Tray } from 'electron'
import { join } from 'node:path'
import { startScreenshotCapture, startWindowShot } from './screenshot'
import { defaultShortcuts, type ShortcutConfig } from './shortcuts'
import { showHistoryWindow } from './windows/historyWindow'
import { showSettingsWindow } from './windows/settingsWindow'

export interface TrayActions {
  isPaused: () => boolean
  togglePause: () => void
  clearHistory: () => void
}

// Dog-silhouette template icon generated from the app icon (build/trayTemplate*.png).
function trayIcon(): Electron.NativeImage {
  const file = app.isPackaged
    ? join(process.resourcesPath, 'trayTemplate.png')
    : join(app.getAppPath(), 'build', 'trayTemplate.png')
  const image = nativeImage.createFromPath(file)
  if (image.isEmpty()) {
    // Fallback: 16x16 solid square rendered as a raw BGRA bitmap.
    const size = 16
    const buffer = Buffer.alloc(size * size * 4)
    for (let i = 0; i < size * size; i++) {
      const offset = i * 4
      buffer[offset] = 0x40 // B
      buffer[offset + 1] = 0xa8 // G
      buffer[offset + 2] = 0xff // R
      buffer[offset + 3] = 0xff // A
    }
    return nativeImage.createFromBuffer(buffer, { width: size, height: size })
  }
  if (process.platform === 'darwin') image.setTemplateImage(true)
  return image
}

let currentShortcuts: ShortcutConfig = defaultShortcuts()
let rebuild: (() => void) | null = null

/** Re-renders the tray menu with new accelerators (Preferences edits them at runtime). */
export function updateTrayShortcuts(shortcuts: ShortcutConfig): void {
  currentShortcuts = shortcuts
  rebuild?.()
}

export function createTray(
  actions: TrayActions,
  shortcuts: ShortcutConfig = defaultShortcuts()
): Tray {
  currentShortcuts = shortcuts
  const tray = new Tray(trayIcon())
  tray.setToolTip('Marpic')

  const rebuildMenu = (): void => {
    const paused = actions.isPaused()
    const menu = Menu.buildFromTemplate([
      {
        label: 'Open Marpic',
        accelerator: currentShortcuts.historyPanel,
        click: () => showHistoryWindow()
      },
      {
        label: 'Take Screenshot',
        accelerator: currentShortcuts.screenshot,
        click: () => {
          void startScreenshotCapture()
        }
      },
      {
        label: 'Capture Window…',
        accelerator: currentShortcuts.windowShot,
        click: () => {
          void startWindowShot()
        }
      },
      { type: 'separator' },
      {
        label: paused ? 'Resume Clipboard Capture' : 'Pause Clipboard Capture',
        click: () => {
          actions.togglePause()
          rebuildMenu()
        }
      },
      {
        label: 'Preferences…',
        click: () => showSettingsWindow()
      },
      { type: 'separator' },
      {
        label: 'Clear History…',
        click: async () => {
          const { response } = await dialog.showMessageBox({
            type: 'warning',
            buttons: ['Clear History', 'Cancel'],
            defaultId: 1,
            cancelId: 1,
            title: 'Clear History',
            message: 'Clear the entire clipboard history?',
            detail: 'This permanently deletes all clippings. Favorites are removed too.'
          })
          if (response === 0) {
            actions.clearHistory()
          }
        }
      },
      { type: 'separator' },
      {
        label: 'Quit Marpic',
        click: () => app.quit()
      }
    ])
    tray.setContextMenu(menu)
  }

  rebuild = rebuildMenu
  rebuildMenu()
  tray.on('click', () => showHistoryWindow())
  return tray
}
