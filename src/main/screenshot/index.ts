import { dialog, shell, systemPreferences } from 'electron'
import { closeOverlays, openOverlays } from '../windows/overlayWindows'
import { captureAllScreens, hasCaptures } from './capture'

export { registerScreenshotIpc } from './ipc'

async function promptScreenRecordingPermission(reason: 'denied' | 'failed'): Promise<void> {
  const { response } = await dialog.showMessageBox({
    type: 'warning',
    buttons: ['Open System Settings', 'Cancel'],
    defaultId: 0,
    cancelId: 1,
    title: 'Screen Recording Permission',
    message:
      reason === 'denied'
        ? 'Marpic needs Screen Recording permission to capture screenshots.'
        : 'Screen capture failed. Marpic probably lacks Screen Recording permission.',
    detail:
      'Enable it in System Settings → Privacy & Security → Screen Recording, ' +
      'then quit and relaunch Marpic (macOS only applies the grant on restart). ' +
      'In development mode the permission is attributed to the "Electron" app.'
  })
  if (response === 0) {
    void shell.openExternal(
      'x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture'
    )
  }
}

// Freezes every screen and opens one selection overlay per display. The
// overlay windows pull their images back via the overlay:getCapture channel.
export async function startScreenshotCapture(): Promise<void> {
  if (process.platform === 'darwin') {
    const status = systemPreferences.getMediaAccessStatus('screen')
    if (status === 'denied' || status === 'restricted') {
      await promptScreenRecordingPermission('denied')
      return
    }
    // 'not-determined' falls through: the first capture attempt makes macOS
    // show its consent prompt.
  }

  try {
    // Close any previous session FIRST: closing windows clears its captures
    // (see the 'closed' handler in overlayWindows), so capturing before this
    // would wipe the frames we are about to serve.
    closeOverlays()
    await captureAllScreens()
  } catch (error) {
    console.error('[screenshot] capture failed:', error)
    if (process.platform === 'darwin') {
      await promptScreenRecordingPermission('failed')
    }
    return
  }

  // Permission silently missing can resolve with empty thumbnails only.
  if (!hasCaptures()) {
    console.error('[screenshot] capture produced no usable frames')
    if (process.platform === 'darwin') {
      await promptScreenRecordingPermission('failed')
    }
    return
  }

  openOverlays()
}
