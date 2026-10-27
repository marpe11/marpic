import { app } from 'electron'
import { ClipboardManager, initClipboardManager } from './clipboard/manager'
import { registerIpcHandlers } from './ipc'
import { applyLaunchAtLogin } from './launchAtLogin'
import { registerScreenshotIpc, startScreenshotCapture, startWindowShot } from './screenshot'
import { defaultShortcuts, registerShortcuts, unregisterShortcuts } from './shortcuts'
import { deleteBlob } from './storage/blobs'
import { clearHistory, initDatabase } from './storage/db'
import { getSetting } from './storage/settings'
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

    let shortcuts
    try {
      shortcuts = getSetting('shortcuts')
      // Re-apply at every boot so the OS registration survives app updates
      // and reinstalls (new exe path on Windows).
      applyLaunchAtLogin(getSetting('launchAtLogin'))
    } catch {
      shortcuts = defaultShortcuts()
    }

    createTray(
      {
        isPaused: () => manager.isPaused(),
        togglePause: () => manager.setPaused(!manager.isPaused()),
        clearHistory: () => {
          for (const clipping of clearHistory()) {
            deleteBlob(clipping.blobPath)
          }
          broadcastClippingsChanged()
        }
      },
      shortcuts
    )

    registerShortcuts(
      {
        toggleHistory: toggleHistoryWindow,
        startScreenshot: () => {
          void startScreenshotCapture()
        },
        startWindowShot: () => {
          void startWindowShot()
        }
      },
      shortcuts
    )

    app.on('will-quit', () => {
      unregisterShortcuts()
      manager.stop()
    })
  })

  // Tray app: stay alive when all windows are closed (all platforms).
  app.on('window-all-closed', () => {})
}
