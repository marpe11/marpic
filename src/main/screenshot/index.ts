import { openOverlays } from '../windows/overlayWindows'
import { captureAllScreens } from './capture'

export { registerScreenshotIpc } from './ipc'

// Freezes every screen and opens one selection overlay per display. The
// overlay windows pull their images back via the overlay:getCapture channel.
export async function startScreenshotCapture(): Promise<void> {
  await captureAllScreens()
  openOverlays()
}
