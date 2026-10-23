import { app, BrowserWindow } from 'electron'
import { join } from 'node:path'

let settingsWindow: BrowserWindow | null = null

export function createSettingsWindow(): BrowserWindow {
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    return settingsWindow
  }

  const isMac = process.platform === 'darwin'

  settingsWindow = new BrowserWindow({
    width: 420,
    height: 560,
    show: false,
    frame: false,
    resizable: false,
    skipTaskbar: true,
    // Same Liquid Glass treatment as the history window on macOS.
    ...(isMac
      ? {
          transparent: true,
          vibrancy: 'popover' as const,
          backgroundColor: '#00000000',
          roundedCorners: true
        }
      : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true
    }
  })

  if (process.env['ELECTRON_RENDERER_URL']) {
    settingsWindow.loadURL(`${process.env['ELECTRON_RENDERER_URL']}/settings/index.html`)
  } else {
    settingsWindow.loadFile(join(__dirname, '../renderer/settings/index.html'))
  }

  settingsWindow.on('closed', () => {
    settingsWindow = null
  })

  return settingsWindow
}

export function showSettingsWindow(): void {
  const win = createSettingsWindow()
  win.center()
  win.show()
  win.focus()
}

export function closeSettingsWindow(): void {
  settingsWindow?.close()
}

app.on('before-quit', () => {
  settingsWindow?.destroy()
  settingsWindow = null
})
