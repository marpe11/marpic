import { BrowserWindow, screen } from 'electron'
import { join } from 'node:path'

let pickerWindow: BrowserWindow | null = null

// Frameless panel near the cursor listing open windows for Window Shot.
export function openWinshotPicker(): void {
  closeWinshotPicker()

  const isMac = process.platform === 'darwin'
  pickerWindow = new BrowserWindow({
    width: 580,
    height: 440,
    show: false,
    frame: false,
    skipTaskbar: true,
    resizable: false,
    alwaysOnTop: true,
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

  // Position near the cursor, clamped to the display it is on.
  const cursor = screen.getCursorScreenPoint()
  const display = screen.getDisplayNearestPoint(cursor)
  const area = display.workArea
  const x = Math.min(Math.max(cursor.x - 290, area.x), area.x + area.width - 580)
  const y = Math.min(Math.max(cursor.y - 40, area.y), area.y + area.height - 440)
  pickerWindow.setPosition(x, y)

  if (process.env['ELECTRON_RENDERER_URL']) {
    pickerWindow.loadURL(`${process.env['ELECTRON_RENDERER_URL']}/winshot/index.html`)
  } else {
    pickerWindow.loadFile(join(__dirname, '../renderer/winshot/index.html'))
  }

  pickerWindow.once('ready-to-show', () => {
    pickerWindow?.show()
    pickerWindow?.focus()
  })

  // Clicking anywhere else dismisses the picker (like the history panel).
  pickerWindow.on('blur', () => {
    closeWinshotPicker()
  })

  pickerWindow.on('closed', () => {
    pickerWindow = null
  })
}

export function closeWinshotPicker(): void {
  if (pickerWindow && !pickerWindow.isDestroyed()) {
    pickerWindow.destroy()
  }
  pickerWindow = null
}
