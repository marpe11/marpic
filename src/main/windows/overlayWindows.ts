import { BrowserWindow, screen } from 'electron'
import { join } from 'node:path'
import { clearCaptures } from '../screenshot/capture'

let overlayWindows: BrowserWindow[] = []

export function openOverlays(displayIds?: number[]): void {
  closeOverlays()

  const cursorDisplay = screen.getDisplayNearestPoint(screen.getCursorScreenPoint())

  for (const display of screen.getAllDisplays()) {
    // Window Shot opens the editor only on the display under the cursor.
    if (displayIds && !displayIds.includes(display.id)) continue
    const isMac = process.platform === 'darwin'
    const win = new BrowserWindow({
      x: display.bounds.x,
      y: display.bounds.y,
      width: display.bounds.width,
      height: display.bounds.height,
      // Native fullscreen on macOS would jump to a new Space; a frameless
      // window pinned at screen-saver level covers the display instead.
      fullscreen: !isMac,
      frame: false,
      transparent: true,
      enableLargerThanScreen: isMac,
      alwaysOnTop: true,
      skipTaskbar: true,
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      hasShadow: false,
      webPreferences: {
        preload: join(__dirname, '../preload/index.js'),
        sandbox: false,
        contextIsolation: true
      }
    })

    win.setAlwaysOnTop(true, 'screen-saver')
    if (isMac) {
      win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
    }

    if (process.env['ELECTRON_RENDERER_URL']) {
      win.loadURL(`${process.env['ELECTRON_RENDERER_URL']}/overlay/index.html#displayId=${display.id}`)
    } else {
      win.loadFile(join(__dirname, '../renderer/overlay/index.html'), {
        hash: `displayId=${display.id}`
      })
    }

    win.on('closed', () => {
      overlayWindows = overlayWindows.filter((w) => w !== win)
      if (overlayWindows.length === 0) {
        clearCaptures()
      }
    })

    overlayWindows.push(win)

    // The display under the cursor gets keyboard focus (Lightshot behavior).
    if (display.id === cursorDisplay.id) {
      win.once('ready-to-show', () => {
        win.focus()
      })
    }
  }
}

export function closeOverlays(): void {
  for (const win of overlayWindows) {
    if (!win.isDestroyed()) {
      win.destroy()
    }
  }
  overlayWindows = []
  // NOTE: captures are cleared by the 'closed' handler above once the last
  // window is gone — never here, because openOverlays() calls closeOverlays()
  // for reentrancy right AFTER a fresh captureAllScreens().
}

export function overlaysOpen(): boolean {
  return overlayWindows.length > 0
}

// Used by the save flow: overlays sit at screen-saver level, which would hide
// a normal-level save dialog behind them. Lower them while the dialog is up.
export function setOverlaysAlwaysOnTop(flag: boolean): void {
  for (const win of overlayWindows) {
    if (!win.isDestroyed()) {
      win.setAlwaysOnTop(flag, flag ? 'screen-saver' : 'normal')
    }
  }
}
