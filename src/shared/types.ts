export type ClippingType =
  | 'text'
  | 'url'
  | 'email'
  | 'color'
  | 'image'
  | 'screenshot'
  | 'file'

export interface Clipping {
  id: number
  types: ClippingType[]
  content: string
  sourceApp: string | null
  sourceIcon: string | null
  windowTitle: string | null
  createdAt: number
  favorite: boolean
  collectionId: number | null
  hash: string
  sensitive: boolean
  blobPath: string | null
  contentPreview: string | null
}

export interface NewClipping {
  types: ClippingType[]
  content: string
  sourceApp?: string | null
  sourceIcon?: string | null
  windowTitle?: string | null
  hash: string
  sensitive?: boolean
  blobPath?: string | null
  contentPreview?: string | null
}

export interface ClippingFilter {
  favoritesOnly?: boolean
  sourceApp?: string
  type?: ClippingType | 'sensitive'
  collectionId?: number
  from?: number
  to?: number
  limit?: number
}

export interface AppFacet {
  name: string
  icon: string | null
  count: number
}

export interface TypeFacet {
  type: ClippingType | 'sensitive'
  count: number
}

export interface CollectionWithCount extends Collection {
  count: number
}

export type DefaultAction = 'copy' | 'paste' | 'copyAndPaste'

export interface ShortcutConfig {
  historyPanel: string
  screenshot: string
  windowShot: string
}

export interface MarpicSettings {
  historyLimit: number
  historyDays: number
  ignorePasswords: boolean
  playCopiedSound: boolean
  gridRows: number
  gridColumns: number
  defaultAction: DefaultAction
  pinned: boolean
  launchAtLogin: boolean
  shortcuts: ShortcutConfig
}

export interface Collection {
  id: number
  name: string
  createdAt: number
}

export interface OverlayCapture {
  displayId: number
  dataUrl: string
  width: number
  height: number
  scaleFactor: number
  // 'window' captures come from Window Shot: the overlay letterboxes the image
  // (aspect differs from the display) and pre-selects the whole window.
  kind?: 'screen' | 'window'
}

export interface WindowInfo {
  id: string
  name: string
  appIconDataUrl: string | null
  thumbnailDataUrl: string
}

export interface ScreenshotSave {
  dataUrl: string
  suggestedName?: string
}

export interface MarpicApi {
  listClippings: (limit?: number) => Promise<Clipping[]>
  searchClippings: (query: string) => Promise<Clipping[]>
  deleteClipping: (id: number) => Promise<void>
  toggleFavorite: (id: number) => Promise<Clipping | null>
  startScreenshot: () => Promise<void>
  closeOverlays: () => Promise<void>
  getOverlayCapture: (displayId: number) => Promise<OverlayCapture | null>
  saveScreenshot: (payload: ScreenshotSave) => Promise<string | null>
  copyScreenshot: (dataUrl: string) => Promise<void>
  printScreenshot: (dataUrl: string) => Promise<void>
  startWindowShot: () => Promise<void>
  listWindows: () => Promise<WindowInfo[]>
  pickWindow: (sourceId: string) => Promise<void>
  closeWindowShot: () => Promise<void>
  listClippingsFiltered: (filter: ClippingFilter) => Promise<Clipping[]>
  copyClipping: (id: number, asPlainText?: boolean) => Promise<void>
  clearClippings: () => Promise<void>
  getClippingBlob: (id: number) => Promise<string | null>
  listApps: () => Promise<AppFacet[]>
  listTypes: () => Promise<TypeFacet[]>
  listCollections: () => Promise<CollectionWithCount[]>
  createCollection: (name: string) => Promise<Collection>
  renameCollection: (id: number, name: string) => Promise<void>
  deleteCollection: (id: number) => Promise<void>
  assignToCollection: (clippingId: number, collectionId: number | null) => Promise<void>
  getSettings: () => Promise<MarpicSettings>
  setSetting: <K extends keyof MarpicSettings>(key: K, value: MarpicSettings[K]) => Promise<void>
  closeSettingsWindow: () => Promise<void>
  setWatcherPaused: (paused: boolean) => Promise<void>
  isWatcherPaused: () => Promise<boolean>
  hideHistory: () => Promise<void>
  onClippingsChanged: (callback: () => void) => () => void
}
