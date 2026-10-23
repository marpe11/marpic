import { BrowserWindow, dialog, ipcMain } from 'electron'
import { IpcChannels } from '../../shared/ipc-channels'
import type { OverlayCapture, ScreenshotSave, WindowInfo } from '../../shared/types'
import { closeOverlays, setOverlaysAlwaysOnTop } from '../windows/overlayWindows'
import { closeWinshotPicker } from '../windows/winshotWindow'
import {
  copyScreenshotToClipboard,
  getCapture,
  printScreenshot,
  saveScreenshotToDisk
} from './capture'
import { listOpenWindows, pickWindowShot, startWindowShot } from './windowShot'

function reportFailure(what: string, error: unknown): void {
  console.error(`[screenshot] ${what} failed:`, error)
  dialog.showErrorBox(
    'Marpic',
    `${what} failed: ${error instanceof Error ? error.message : String(error)}`
  )
}

// Registers the screenshot-related IPC handlers consumed by the overlay
// renderer via window.marpic. Call once from the main process bootstrap.
export function registerScreenshotIpc(): void {
  ipcMain.handle(
    IpcChannels.OverlayGetCapture,
    (_event, displayId: number): OverlayCapture | null => getCapture(displayId)
  )

  ipcMain.handle(
    IpcChannels.ScreenshotSave,
    async (event, payload: ScreenshotSave): Promise<string | null> => {
      try {
        // Unparented dialog with overlays lowered: a sheet on a frameless,
        // transparent, screen-saver-level window is unreliable on macOS, and a
        // normal dialog would open behind the overlays.
        setOverlaysAlwaysOnTop(false)
        BrowserWindow.fromWebContents(event.sender)?.focus()
        const filePath = await saveScreenshotToDisk(null, payload)
        if (filePath) {
          closeOverlays()
        } else {
          setOverlaysAlwaysOnTop(true)
        }
        return filePath
      } catch (error) {
        setOverlaysAlwaysOnTop(true)
        reportFailure('Save', error)
        return null
      }
    }
  )

  ipcMain.handle(IpcChannels.ScreenshotCopy, async (_event, dataUrl: string): Promise<void> => {
    try {
      await copyScreenshotToClipboard(dataUrl)
      closeOverlays()
    } catch (error) {
      reportFailure('Copy', error)
    }
  })

  ipcMain.handle(IpcChannels.ScreenshotPrint, async (_event, dataUrl: string): Promise<void> => {
    // Lightshot hides the overlays before printing.
    closeOverlays()
    try {
      await printScreenshot(dataUrl)
    } catch (error) {
      reportFailure('Print', error)
    }
  })

  ipcMain.handle(IpcChannels.OverlayClose, (): void => {
    closeOverlays()
  })

  ipcMain.handle(IpcChannels.WindowShotStart, async (): Promise<void> => {
    await startWindowShot()
  })

  ipcMain.handle(IpcChannels.WindowShotList, async (): Promise<WindowInfo[]> => {
    return listOpenWindows()
  })

  ipcMain.handle(IpcChannels.WindowShotPick, async (_event, sourceId: string): Promise<void> => {
    await pickWindowShot(sourceId)
  })

  ipcMain.handle(IpcChannels.WindowShotClose, (): void => {
    closeWinshotPicker()
  })
}
