import { useEffect, useRef, useState } from 'react'

const IS_MAC = navigator.userAgent.includes('Mac OS X')

// Electron accelerator key names that differ from KeyboardEvent.key.
const KEY_MAP: Record<string, string> = {
  ' ': 'Space',
  '+': 'Plus',
  Enter: 'Return',
  ArrowUp: 'Up',
  ArrowDown: 'Down',
  ArrowLeft: 'Left',
  ArrowRight: 'Right'
}

function acceleratorFromEvent(event: KeyboardEvent): string | null {
  if (['Meta', 'Control', 'Alt', 'Shift'].includes(event.key)) return null
  const parts: string[] = []
  if (event.metaKey) parts.push('Command')
  if (event.ctrlKey) parts.push('Control')
  if (event.altKey) parts.push('Alt')
  if (event.shiftKey) parts.push('Shift')
  if (parts.length === 0) return null // global shortcuts need a modifier
  const mapped = KEY_MAP[event.key] ?? event.key
  parts.push(mapped.length === 1 ? mapped.toUpperCase() : mapped)
  return parts.join('+')
}

export function formatAccelerator(accelerator: string): string {
  if (!accelerator) return 'Not set'
  const parts = accelerator.split('+')
  if (!IS_MAC) return parts.join('+')
  const symbols: Record<string, string> = {
    Command: '⌘',
    CommandOrControl: '⌘',
    Control: '⌃',
    Alt: '⌥',
    Shift: '⇧',
    Super: '⌘'
  }
  return parts.map((part) => symbols[part] ?? part).join('')
}

interface ShortcutFieldProps {
  label: string
  value: string
  error: boolean
  onRecord: (accelerator: string) => void
}

export function ShortcutField(props: ShortcutFieldProps): React.JSX.Element {
  const [recording, setRecording] = useState(false)
  const buttonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!recording) return
    const onKeyDown = (event: KeyboardEvent): void => {
      event.preventDefault()
      event.stopPropagation()
      if (event.key === 'Escape') {
        setRecording(false)
        return
      }
      const accelerator = acceleratorFromEvent(event)
      if (accelerator) {
        setRecording(false)
        props.onRecord(accelerator)
      }
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recording])

  return (
    <div className="shortcut-row">
      <span className="shortcut-label">{props.label}</span>
      <button
        ref={buttonRef}
        className={`shortcut-recorder${recording ? ' shortcut-recorder-active' : ''}${
          props.error ? ' shortcut-recorder-error' : ''
        }`}
        onClick={() => setRecording((current) => !current)}
      >
        {recording ? 'Type shortcut…' : formatAccelerator(props.value)}
      </button>
    </div>
  )
}
