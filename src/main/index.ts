import { app } from 'electron'
import { ClipboardManager, initClipboardManager } from './clipboard/manager'
import { registerIpcHandlers } from './ipc'
import { registerScreenshotIpc, startScreenshotCapture } from './screenshot'
import { registerShortcuts, unregisterShortcuts } from './shortcuts'
import { deleteBlob } from './storage/blobs'
import { clearHistory, initDatabase } from './storage/db'
import { createTray } from './tray'
import { broadcastClippingsChanged, showHistoryWindow, toggleHistoryWindow } from './windows/historyWindow'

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

    const manager: ClipboardManager = initClipboardManager()
    registerIpcHandlers(manager)
    registerScreenshotIpc()
    manager.start()

    createTray({
      isPaused: () => manager.isPaused(),
      togglePause: () => manager.setPaused(!manager.isPaused()),
      clearHistory: () => {
        for (const clipping of clearHistory()) {
          deleteBlob(clipping.blobPath)
        }
        broadcastClippingsChanged()
      }
    })

    registerShortcuts({
      toggleHistory: toggleHistoryWindow,
      startScreenshot: () => {
        void startScreenshotCapture()
      }
    })

    app.on('will-quit', () => {
      unregisterShortcuts()
      manager.stop()
    })
  })

  // Tray app: stay alive when all windows are closed (all platforms).
  app.on('window-all-closed', () => {})
}
