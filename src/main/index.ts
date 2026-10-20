import { app } from 'electron'
import { ClipboardWatcher } from './clipboard/watcher'
import { registerIpcHandlers } from './ipc'
import { registerShortcuts, unregisterShortcuts } from './shortcuts'
import { clearHistory, initDatabase, insertClipping } from './storage/db'
import { createTray } from './tray'
import { showHistoryWindow, toggleHistoryWindow } from './windows/historyWindow'
import { openOverlays } from './windows/overlayWindows'

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    showHistoryWindow()
  })

  // Tray-style app: no dock icon on macOS.
  if (process.platform === 'darwin') {
    app.dock?.hide()
  }

  app.whenReady().then(() => {
    initDatabase()
    registerIpcHandlers()

    const watcher = new ClipboardWatcher()
    watcher.on('change', ({ types, content, hash }) => {
      // TODO: classification, source app detection, transient filters (SPEC §2.1/2.2)
      insertClipping({ types, content, hash })
    })
    watcher.start()

    createTray({
      isPaused: () => !watcher.isRunning(),
      togglePause: () => {
        if (watcher.isRunning()) {
          watcher.stop()
        } else {
          watcher.start()
        }
      },
      clearHistory: () => clearHistory()
    })

    registerShortcuts({
      toggleHistory: toggleHistoryWindow,
      startScreenshot: openOverlays
    })

    app.on('will-quit', () => {
      unregisterShortcuts()
      watcher.stop()
    })
  })

  // Tray app: stay alive when all windows are closed (all platforms).
  app.on('window-all-closed', () => {})
}
