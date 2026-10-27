import { useEffect, useState } from 'react'
import type { MarpicSettings, ShortcutConfig } from '../../../shared/types'
import { ShortcutField } from './ShortcutField'

const IS_MAC = navigator.userAgent.includes('Mac OS X')

const DEFAULT_SHORTCUTS: ShortcutConfig = {
  historyPanel: 'CommandOrControl+Alt+V',
  screenshot: IS_MAC ? 'Command+Shift+9' : 'PrintScreen',
  windowShot: IS_MAC ? 'Command+Shift+8' : 'Alt+PrintScreen'
}

const SHORTCUT_ROWS: { key: keyof ShortcutConfig; label: string }[] = [
  { key: 'historyPanel', label: 'Open Marpic' },
  { key: 'screenshot', label: 'Take Screenshot' },
  { key: 'windowShot', label: 'Capture Window' }
]

const MAX_HISTORY_LIMIT = 100_000

export default function App(): React.JSX.Element {
  const [settings, setSettings] = useState<MarpicSettings | null>(null)
  const [limitInput, setLimitInput] = useState('')
  const [shortcutError, setShortcutError] = useState<string | null>(null)

  useEffect(() => {
    window.marpic
      .getSettings()
      .then((loaded) => {
        setSettings(loaded)
        setLimitInput(String(loaded.historyLimit))
      })
      .catch(() => {})
  }, [])

  // Esc closes the window (a recording ShortcutField swallows it first).
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') void window.marpic.closeSettingsWindow()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const commitLimit = (raw: string): void => {
    if (!settings) return
    const value = Math.floor(Number(raw))
    if (!Number.isFinite(value) || value < 1) {
      setLimitInput(String(settings.historyLimit))
      return
    }
    const clamped = Math.min(value, MAX_HISTORY_LIMIT)
    setLimitInput(String(clamped))
    if (clamped === settings.historyLimit) return
    setSettings({ ...settings, historyLimit: clamped })
    void window.marpic.setSetting('historyLimit', clamped)
  }

  const recordShortcut = (key: keyof ShortcutConfig, accelerator: string): void => {
    if (!settings) return
    const conflict = SHORTCUT_ROWS.find(
      (row) => row.key !== key && settings.shortcuts[row.key] === accelerator
    )
    if (conflict) {
      setShortcutError(`Already used by “${conflict.label}”`)
      return
    }
    setShortcutError(null)
    const shortcuts = { ...settings.shortcuts, [key]: accelerator }
    setSettings({ ...settings, shortcuts })
    void window.marpic.setSetting('shortcuts', shortcuts)
  }

  const restoreDefaults = (): void => {
    if (!settings) return
    setShortcutError(null)
    setSettings({ ...settings, shortcuts: DEFAULT_SHORTCUTS })
    void window.marpic.setSetting('shortcuts', DEFAULT_SHORTCUTS)
  }

  const toggleLaunchAtLogin = (): void => {
    if (!settings) return
    const value = !settings.launchAtLogin
    setSettings({ ...settings, launchAtLogin: value })
    void window.marpic.setSetting('launchAtLogin', value)
  }

  return (
    <div className="settings">
      <div className="titlebar">
        <span className="titlebar-title">Preferences</span>
        <button
          className="titlebar-close"
          title="Close"
          onClick={() => void window.marpic.closeSettingsWindow()}
        >
          ✕
        </button>
      </div>

      <div className="settings-body">
        <section className="settings-section">
          <div className="settings-heading">General</div>
          <div className="settings-row settings-row-spread">
            <span className="settings-label">Launch at login</span>
            <button
              type="button"
              role="switch"
              aria-checked={settings?.launchAtLogin ?? false}
              className={`settings-toggle${settings?.launchAtLogin ? ' on' : ''}`}
              disabled={!settings}
              onClick={toggleLaunchAtLogin}
            />
          </div>
          <div className="settings-hint">
            Start Marpic automatically when you sign in. It stays in the tray.
          </div>
        </section>

        <section className="settings-section">
          <div className="settings-heading">History</div>
          <div className="settings-row">
            <span className="settings-label">Keep at most</span>
            <input
              className="settings-number"
              type="number"
              min={1}
              max={MAX_HISTORY_LIMIT}
              value={limitInput}
              disabled={!settings}
              onChange={(event) => setLimitInput(event.target.value)}
              onBlur={(event) => commitLimit(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') commitLimit(limitInput)
              }}
            />
            <span className="settings-unit">clippings</span>
          </div>
          <div className="settings-hint">
            When the limit is reached, the oldest clippings are deleted. Favorites are kept.
          </div>
        </section>

        <section className="settings-section">
          <div className="settings-heading">
            Shortcuts
            <button className="settings-mini" onClick={restoreDefaults} disabled={!settings}>
              Restore defaults
            </button>
          </div>
          {SHORTCUT_ROWS.map((row) => (
            <ShortcutField
              key={row.key}
              label={row.label}
              value={settings?.shortcuts[row.key] ?? ''}
              error={shortcutError !== null}
              onRecord={(accelerator) => recordShortcut(row.key, accelerator)}
            />
          ))}
          {shortcutError ? (
            <div className="settings-error">{shortcutError}</div>
          ) : (
            <div className="settings-hint">
              Click a shortcut and press the new key combination. Esc cancels.
            </div>
          )}
        </section>

        <section className="settings-section">
          <div className="settings-heading">Account</div>
          <button className="login-button" disabled title="Coming soon">
            Log In
          </button>
          <div className="settings-hint">Sync and backup are coming soon.</div>
        </section>
      </div>
    </div>
  )
}
