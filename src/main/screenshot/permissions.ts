import { dialog, shell, systemPreferences } from 'electron'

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

// Returns true when a screen/window capture may proceed. On macOS a denied or
// restricted status prompts the user and blocks; 'not-determined' falls
// through so macOS shows its consent prompt on the first capture attempt.
export async function ensureScreenPermission(): Promise<boolean> {
  if (process.platform !== 'darwin') return true
  const status = systemPreferences.getMediaAccessStatus('screen')
  if (status === 'denied' || status === 'restricted') {
    await promptScreenRecordingPermission('denied')
    return false
  }
  return true
}

export async function reportCaptureFailure(error: unknown): Promise<void> {
  console.error('[screenshot] capture failed:', error)
  if (process.platform === 'darwin') {
    await promptScreenRecordingPermission('failed')
  }
}
