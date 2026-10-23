import { app, BrowserWindow, nativeTheme, screen } from 'electron'
import { join } from 'node:path'
import { IpcChannels } from '../../shared/ipc-channels'
import { getSetting } from '../storage/settings'

// The UI is designed dark-only; pin the theme so macOS vibrancy renders a
// dark material even when the system is in light mode.
nativeTheme.themeSource = 'dark'

let historyWindow: BrowserWindow | null = null
let pinned = false

export function isPinned(): boolean {
  return pinned
}

export function setPinned(value: boolean): void {
  pinned = value
  historyWindow?.setAlwaysOnTop(value)
}

let broadcastTimer: NodeJS.Timeout | null = null

/** Notifies the history window that clipping data changed (debounced). */
export function broadcastClippingsChanged(): void {
  if (broadcastTimer) clearTimeout(broadcastTimer)
  broadcastTimer = setTimeout(() => {
    broadcastTimer = null
    if (historyWindow && !historyWindow.isDestroyed()) {
      historyWindow.webContents.send(IpcChannels.ClippingsChanged)
    }
  }, 50)
}

export function createHistoryWindow(): BrowserWindow {
  if (historyWindow && !historyWindow.isDestroyed()) {
    return historyWindow
  }

  const isMac = process.platform === 'darwin'

  historyWindow = new BrowserWindow({
    width: 600,
    height: 400,
    minWidth: 600,
    minHeight: 400,
    show: false,
    frame: false,
    skipTaskbar: true,
    resizable: true,
    // Liquid Glass (macOS): real desktop blur shines through the window via
    // NSVisualEffectView; the renderer paints translucent glass on top.
    // Other platforms keep the opaque fallback background from CSS.
    ...(isMac
      ? {
          transparent: true,
          vibrancy: 'under-window' as const,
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

  // Restore the persisted "anchor window" preference.
  try {
    setPinned(getSetting('pinned'))
  } catch {
    // settings unavailable (db not ready) — default unpinned
  }

  if (process.env['ELECTRON_RENDERER_URL']) {
    historyWindow.loadURL(`${process.env['ELECTRON_RENDERER_URL']}/history/index.html`)
  } else {
    historyWindow.loadFile(join(__dirname, '../renderer/history/index.html'))
  }

  historyWindow.on('blur', () => {
    if (!pinned) {
      hideHistoryWindow()
    }
  })

  historyWindow.on('closed', () => {
    historyWindow = null
  })

  return historyWindow
}

export function showHistoryWindow(): void {
  const win = createHistoryWindow()

  // Position near the cursor, clamped to the display it is on.
  const cursor = screen.getCursorScreenPoint()
  const display = screen.getDisplayNearestPoint(cursor)
  const { width, height } = win.getBounds()
  const area = display.workArea

  const x = Math.min(Math.max(cursor.x - Math.round(width / 2), area.x), area.x + area.width - width)
  const y = Math.min(Math.max(cursor.y, area.y), area.y + area.height - height)

  win.setPosition(x, y)
  win.show()
  win.focus()
}

export function hideHistoryWindow(): void {
  historyWindow?.hide()
}

export function toggleHistoryWindow(): void {
  if (historyWindow && !historyWindow.isDestroyed() && historyWindow.isVisible()) {
    hideHistoryWindow()
  } else {
    showHistoryWindow()
  }
}

export function destroyHistoryWindow(): void {
  historyWindow?.destroy()
  historyWindow = null
}

app.on('before-quit', () => {
  destroyHistoryWindow()
})
