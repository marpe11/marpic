import type { ToolId } from './types'

export const DRAW_TOOLBAR_SIZE = { width: 40, height: 328 }
export const ACTIONS_TOOLBAR_SIZE = { width: 436, height: 40 }

interface DrawToolDef {
  id: ToolId
  label: string
  icon: React.JSX.Element
}

// Order matches the Lightshot DrawToolbar (docs/re/lightshot-spec.md §5).
// New tools can be appended here; the bar grows automatically.
const DRAW_TOOLS: DrawToolDef[] = [
  {
    id: 'pencil',
    label: 'Pencil',
    icon: (
      <svg viewBox="0 0 16 16" width="16" height="16">
        <path d="M2 14 L4 10 L12 2 L14 4 L6 12 Z" fill="currentColor" />
      </svg>
    )
  },
  {
    id: 'line',
    label: 'Line',
    icon: (
      <svg viewBox="0 0 16 16" width="16" height="16">
        <path d="M2 14 L14 2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
    )
  },
  {
    id: 'arrow',
    label: 'Arrow',
    icon: (
      <svg viewBox="0 0 16 16" width="16" height="16">
        <path
          d="M2 14 L13 3 M13 3 L8.5 3.5 M13 3 L12.5 7.5"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          fill="none"
        />
      </svg>
    )
  },
  {
    id: 'ellipse',
    label: 'Ellipse',
    icon: (
      <svg viewBox="0 0 16 16" width="16" height="16">
        <ellipse cx="8" cy="8" rx="6" ry="4.5" stroke="currentColor" strokeWidth="1.6" fill="none" />
      </svg>
    )
  },
  {
    id: 'rectangle',
    label: 'Rectangle',
    icon: (
      <svg viewBox="0 0 16 16" width="16" height="16">
        <rect x="2.5" y="3.5" width="11" height="9" stroke="currentColor" strokeWidth="1.6" fill="none" />
      </svg>
    )
  },
  {
    id: 'marker',
    label: 'Marker',
    icon: (
      <svg viewBox="0 0 16 16" width="16" height="16">
        <path d="M3 12 L12 3" stroke="currentColor" strokeWidth="4" strokeLinecap="round" opacity="0.5" />
        <path d="M2 14 L4 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
    )
  },
  {
    id: 'blur',
    label: 'Blur (pixelate)',
    icon: (
      <svg viewBox="0 0 16 16" width="16" height="16">
        <rect x="2" y="2" width="5" height="5" fill="currentColor" opacity="0.9" />
        <rect x="9" y="2" width="5" height="5" fill="currentColor" opacity="0.35" />
        <rect x="2" y="9" width="5" height="5" fill="currentColor" opacity="0.55" />
        <rect x="9" y="9" width="5" height="5" fill="currentColor" opacity="0.75" />
      </svg>
    )
  },
  {
    id: 'text',
    label: 'Text',
    icon: (
      <svg viewBox="0 0 16 16" width="16" height="16">
        <text x="3" y="12.5" fontSize="12" fontFamily="Verdana, sans-serif" fill="currentColor">
          T
        </text>
      </svg>
    )
  }
]

export interface DrawToolbarProps {
  left: number
  top: number
  activeTool: ToolId | null
  color: string
  canUndo: boolean
  onSelectTool: (tool: ToolId | null) => void
  onColorChange: (color: string) => void
  onUndo: () => void
  shortcutPrefix: string
}

export function DrawToolbar(props: DrawToolbarProps): React.JSX.Element {
  return (
    <div className="toolbar draw-toolbar" style={{ left: props.left, top: props.top }}>
      {DRAW_TOOLS.map((tool) => (
        <button
          key={tool.id}
          type="button"
          className={`tool-btn${props.activeTool === tool.id ? ' active' : ''}`}
          title={tool.label}
          onClick={() => props.onSelectTool(props.activeTool === tool.id ? null : tool.id)}
        >
          {tool.icon}
        </button>
      ))}
      <label
        className="tool-btn color-btn"
        title="Color"
        style={{ borderBottom: `4px solid ${props.color}` }}
      >
        <svg viewBox="0 0 16 16" width="16" height="16">
          <circle cx="8" cy="8" r="5.5" fill={props.color} stroke="currentColor" strokeWidth="1" />
        </svg>
        <input
          type="color"
          value={props.color}
          onChange={(e) => props.onColorChange(e.target.value)}
        />
      </label>
      <button
        type="button"
        className="tool-btn"
        title={`Undo (${props.shortcutPrefix}Z)`}
        disabled={!props.canUndo}
        onClick={props.onUndo}
      >
        <svg viewBox="0 0 16 16" width="16" height="16">
          <path
            d="M6 3 L2 7 L6 11 M2 7 H10 A4 4 0 0 1 10 15"
            stroke="currentColor"
            strokeWidth="1.8"
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
    </div>
  )
}

export type ActionId = 'save' | 'copy' | 'print' | 'code' | 'close'

interface ActionDef {
  id: ActionId
  label: string
  key: string
}

// Upload/Share/Search (Lightshot phase 2) slot in here without layout changes.
const ACTIONS: ActionDef[] = [
  { id: 'save', label: 'Save', key: 'S' },
  { id: 'copy', label: 'Copy', key: 'C' },
  { id: 'print', label: 'Print', key: 'P' },
  { id: 'code', label: 'Code Shot', key: 'K' },
  { id: 'close', label: 'Close', key: 'X' }
]

export interface ActionsToolbarProps {
  left: number
  top: number
  shortcutPrefix: string
  onAction: (action: ActionId) => void
}

export function ActionsToolbar(props: ActionsToolbarProps): React.JSX.Element {
  return (
    <div className="toolbar actions-toolbar" style={{ left: props.left, top: props.top }}>
      {ACTIONS.map((action) => (
        <button
          key={action.id}
          type="button"
          className="action-btn"
          onClick={() => props.onAction(action.id)}
        >
          <span>{action.label}</span>
          <kbd>
            {props.shortcutPrefix}
            {action.key}
          </kbd>
        </button>
      ))}
    </div>
  )
}
