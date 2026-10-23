import { closeOverlays, openOverlays } from '../windows/overlayWindows'
import { captureAllScreens, hasCaptures } from './capture'
import { ensureScreenPermission, reportCaptureFailure } from './permissions'

export { registerScreenshotIpc } from './ipc'
export { startWindowShot } from './windowShot'

// Freezes every screen and opens one selection overlay per display. The
// overlay windows pull their images back via the overlay:getCapture channel.
export async function startScreenshotCapture(): Promise<void> {
  if (!(await ensureScreenPermission())) return

  try {
    // Close any previous session FIRST: closing windows clears its captures
    // (see the 'closed' handler in overlayWindows), so capturing before this
    // would wipe the frames we are about to serve.
    closeOverlays()
    await captureAllScreens()
  } catch (error) {
    await reportCaptureFailure(error)
    return
  }

  // Permission silently missing can resolve with empty thumbnails only.
  if (!hasCaptures()) {
    console.error('[screenshot] capture produced no usable frames')
    await reportCaptureFailure(new Error('no usable frames'))
    return
  }

  openOverlays()
}
