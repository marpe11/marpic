import { app, BrowserWindow, screen } from 'electron'
import { join } from 'node:path'

let historyWindow: BrowserWindow | null = null
let pinned = false

export function isPinned(): boolean {
  return pinned
}

export function setPinned(value: boolean): void {
  pinned = value
  historyWindow?.setAlwaysOnTop(value)
}

export function createHistoryWindow(): BrowserWindow {
  if (historyWindow && !historyWindow.isDestroyed()) {
    return historyWindow
  }

  historyWindow = new BrowserWindow({
    width: 600,
    height: 400,
    minWidth: 600,
    minHeight: 400,
    show: false,
    frame: false,
    skipTaskbar: true,
    resizable: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true
    }
  })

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
