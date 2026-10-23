import { CODE_SHOT_PRESETS } from './codeShot'

export const CODE_SHOT_PANEL_SIZE = { width: 236, height: 96 }

export interface CodeShotPanelProps {
  left: number
  top: number
  selectedPresetId: string
  onSelectPreset: (id: string) => void
  onCopy: () => void
  onSave: () => void
}

// Popover anchored above the actions toolbar: gradient preset swatches plus
// the two exits (Copy / Save) for the framed code screenshot.
export function CodeShotPanel(props: CodeShotPanelProps): React.JSX.Element {
  return (
    <div className="toolbar codeshot-panel" style={{ left: props.left, top: props.top }}>
      <div className="codeshot-swatches">
        {CODE_SHOT_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            className={`codeshot-swatch${props.selectedPresetId === preset.id ? ' active' : ''}`}
            title={preset.name}
            style={{
              background: `linear-gradient(${preset.angle}deg, ${preset.from}, ${preset.to})`
            }}
            onClick={() => props.onSelectPreset(preset.id)}
          />
        ))}
      </div>
      <div className="codeshot-actions">
        <button type="button" className="action-btn" onClick={props.onCopy}>
          Copy
        </button>
        <button type="button" className="action-btn" onClick={props.onSave}>
          Save
        </button>
      </div>
    </div>
  )
}
