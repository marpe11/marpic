import { desktopCapturer, screen } from 'electron'
import type { WindowInfo } from '../../shared/types'
import { closeOverlays, openOverlays } from '../windows/overlayWindows'
import { closeWinshotPicker, openWinshotPicker } from '../windows/winshotWindow'
import { setCapture } from './capture'
import { ensureScreenPermission, reportCaptureFailure } from './permissions'

// Lists capturable windows (small thumbnails for the picker grid).
export async function listOpenWindows(): Promise<WindowInfo[]> {
  if (!(await ensureScreenPermission())) return []
  try {
    const sources = await desktopCapturer.getSources({
      types: ['window'],
      thumbnailSize: { width: 480, height: 300 },
      fetchWindowIcons: true
    })
    return sources
      .filter((source) => !source.thumbnail.isEmpty())
      .map((source) => ({
        id: source.id,
        name: source.name,
        appIconDataUrl:
          source.appIcon && !source.appIcon.isEmpty() ? source.appIcon.toDataURL() : null,
        thumbnailDataUrl: source.thumbnail.toDataURL()
      }))
  } catch (error) {
    await reportCaptureFailure(error)
    return []
  }
}

// Window Shot entry point (tray + hotkey): opens the window picker panel.
export async function startWindowShot(): Promise<void> {
  if (!(await ensureScreenPermission())) return
  closeOverlays()
  openWinshotPicker()
}

// Picker selection: grab the window at full resolution and hand it to the
// overlay editor on the cursor display, pre-selected.
export async function pickWindowShot(sourceId: string): Promise<void> {
  try {
    const sources = await desktopCapturer.getSources({
      types: ['window'],
      thumbnailSize: { width: 5120, height: 2880 }
    })
    const source = sources.find((s) => s.id === sourceId)
    closeWinshotPicker()
    if (!source || source.thumbnail.isEmpty()) {
      console.error(`[windowshot] source not found or empty: ${sourceId}`)
      return
    }

    const display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
    const size = source.thumbnail.getSize()

    // Close before setCapture: closing the last overlay clears the capture map.
    closeOverlays()
    setCapture({
      displayId: display.id,
      dataUrl: source.thumbnail.toDataURL(),
      width: size.width,
      height: size.height,
      scaleFactor: display.scaleFactor,
      kind: 'window'
    })
    openOverlays([display.id])
  } catch (error) {
    await reportCaptureFailure(error)
  }
}
