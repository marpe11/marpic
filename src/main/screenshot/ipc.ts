import { BrowserWindow, ipcMain } from 'electron'
import { IpcChannels } from '../../shared/ipc-channels'
import type { OverlayCapture, ScreenshotSave } from '../../shared/types'
import { closeOverlays } from '../windows/overlayWindows'
import {
  copyScreenshotToClipboard,
  getCapture,
  printScreenshot,
  saveScreenshotToDisk
} from './capture'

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
      const parent = BrowserWindow.fromWebContents(event.sender)
      const filePath = await saveScreenshotToDisk(parent, payload)
      if (filePath) closeOverlays()
      return filePath
    }
  )

  ipcMain.handle(IpcChannels.ScreenshotCopy, async (_event, dataUrl: string): Promise<void> => {
    await copyScreenshotToClipboard(dataUrl)
    closeOverlays()
  })

  ipcMain.handle(IpcChannels.ScreenshotPrint, async (_event, dataUrl: string): Promise<void> => {
    // Lightshot hides the overlays before printing.
    closeOverlays()
    await printScreenshot(dataUrl)
  })

  ipcMain.handle(IpcChannels.OverlayClose, (): void => {
    closeOverlays()
  })
}
