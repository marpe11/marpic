import { BrowserWindow, screen } from 'electron'
import { join } from 'node:path'

let overlayWindows: BrowserWindow[] = []

export function openOverlays(): void {
  closeOverlays()

  for (const display of screen.getAllDisplays()) {
    const win = new BrowserWindow({
      x: display.bounds.x,
      y: display.bounds.y,
      width: display.bounds.width,
      height: display.bounds.height,
      fullscreen: true,
      frame: false,
      transparent: true,
      alwaysOnTop: true,
      skipTaskbar: true,
      resizable: false,
      movable: false,
      webPreferences: {
        preload: join(__dirname, '../preload/index.js'),
        sandbox: false,
        contextIsolation: true
      }
    })

    if (process.env['ELECTRON_RENDERER_URL']) {
      win.loadURL(`${process.env['ELECTRON_RENDERER_URL']}/overlay/index.html`)
    } else {
      win.loadFile(join(__dirname, '../renderer/overlay/index.html'))
    }

    win.on('closed', () => {
      overlayWindows = overlayWindows.filter((w) => w !== win)
    })

    overlayWindows.push(win)
  }
}

export function closeOverlays(): void {
  for (const win of overlayWindows) {
    if (!win.isDestroyed()) {
      win.destroy()
    }
  }
  overlayWindows = []
}

export function overlaysOpen(): boolean {
  return overlayWindows.length > 0
}
