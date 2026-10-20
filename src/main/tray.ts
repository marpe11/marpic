import { app, dialog, Menu, nativeImage, Tray } from 'electron'
import { startScreenshotCapture } from './screenshot'
import { showHistoryWindow } from './windows/historyWindow'

export interface TrayActions {
  isPaused: () => boolean
  togglePause: () => void
  clearHistory: () => void
}

// 16x16 solid square rendered as a raw BGRA bitmap placeholder icon.
function placeholderIcon(): Electron.NativeImage {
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

export function createTray(actions: TrayActions): Tray {
  const tray = new Tray(placeholderIcon())
  tray.setToolTip('Marpic')

  const rebuildMenu = (): void => {
    const paused = actions.isPaused()
    const menu = Menu.buildFromTemplate([
      {
        label: 'Open Marpic',
        click: () => showHistoryWindow()
      },
      {
        label: 'Take Screenshot',
        click: () => {
          void startScreenshotCapture()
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
        click: () => {
          // Stub: no dedicated preferences window yet — open the history window,
          // where grid/pin settings are already exposed.
          console.log('[tray] Preferences requested (stub: opening history window)')
          showHistoryWindow()
        }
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

  rebuildMenu()
  tray.on('click', () => showHistoryWindow())
  return tray
}
