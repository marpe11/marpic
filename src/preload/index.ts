import { contextBridge, ipcRenderer } from 'electron'
import { IpcChannels } from '../shared/ipc-channels'
import type {
  AppFacet,
  Clipping,
  ClippingFilter,
  Collection,
  CollectionWithCount,
  MarpicApi,
  MarpicSettings,
  OverlayCapture,
  ScreenshotSave,
  TypeFacet,
  WindowInfo
} from '../shared/types'

const api: MarpicApi = {
  listClippings: (limit?: number): Promise<Clipping[]> =>
    ipcRenderer.invoke(IpcChannels.ClippingsList, limit),
  searchClippings: (query: string): Promise<Clipping[]> =>
    ipcRenderer.invoke(IpcChannels.ClippingsSearch, query),
  deleteClipping: (id: number): Promise<void> =>
    ipcRenderer.invoke(IpcChannels.ClippingsDelete, id),
  toggleFavorite: (id: number): Promise<Clipping | null> =>
    ipcRenderer.invoke(IpcChannels.ClippingsToggleFavorite, id),
  startScreenshot: (): Promise<void> => ipcRenderer.invoke(IpcChannels.ScreenshotStart),
  closeOverlays: (): Promise<void> => ipcRenderer.invoke(IpcChannels.OverlayClose),
  getOverlayCapture: (displayId: number): Promise<OverlayCapture | null> =>
    ipcRenderer.invoke(IpcChannels.OverlayGetCapture, displayId),
  saveScreenshot: (payload: ScreenshotSave): Promise<string | null> =>
    ipcRenderer.invoke(IpcChannels.ScreenshotSave, payload),
  copyScreenshot: (dataUrl: string): Promise<void> =>
    ipcRenderer.invoke(IpcChannels.ScreenshotCopy, dataUrl),
  printScreenshot: (dataUrl: string): Promise<void> =>
    ipcRenderer.invoke(IpcChannels.ScreenshotPrint, dataUrl),
  startWindowShot: (): Promise<void> => ipcRenderer.invoke(IpcChannels.WindowShotStart),
  listWindows: (): Promise<WindowInfo[]> => ipcRenderer.invoke(IpcChannels.WindowShotList),
  pickWindow: (sourceId: string): Promise<void> =>
    ipcRenderer.invoke(IpcChannels.WindowShotPick, sourceId),
  closeWindowShot: (): Promise<void> => ipcRenderer.invoke(IpcChannels.WindowShotClose),
  listClippingsFiltered: (filter: ClippingFilter): Promise<Clipping[]> =>
    ipcRenderer.invoke(IpcChannels.ClippingsListFiltered, filter),
  copyClipping: (id: number, asPlainText?: boolean): Promise<void> =>
    ipcRenderer.invoke(IpcChannels.ClippingsCopy, id, asPlainText),
  clearClippings: (): Promise<void> => ipcRenderer.invoke(IpcChannels.ClippingsClear),
  getClippingBlob: (id: number): Promise<string | null> =>
    ipcRenderer.invoke(IpcChannels.ClippingsGetBlob, id),
  listApps: (): Promise<AppFacet[]> => ipcRenderer.invoke(IpcChannels.ClippingsApps),
  listTypes: (): Promise<TypeFacet[]> => ipcRenderer.invoke(IpcChannels.ClippingsTypes),
  listCollections: (): Promise<CollectionWithCount[]> =>
    ipcRenderer.invoke(IpcChannels.CollectionsList),
  createCollection: (name: string): Promise<Collection> =>
    ipcRenderer.invoke(IpcChannels.CollectionsCreate, name),
  renameCollection: (id: number, name: string): Promise<void> =>
    ipcRenderer.invoke(IpcChannels.CollectionsRename, id, name),
  deleteCollection: (id: number): Promise<void> =>
    ipcRenderer.invoke(IpcChannels.CollectionsDelete, id),
  assignToCollection: (clippingId: number, collectionId: number | null): Promise<void> =>
    ipcRenderer.invoke(IpcChannels.CollectionsAssign, clippingId, collectionId),
  getSettings: (): Promise<MarpicSettings> => ipcRenderer.invoke(IpcChannels.SettingsGet),
  setSetting: <K extends keyof MarpicSettings>(key: K, value: MarpicSettings[K]): Promise<void> =>
    ipcRenderer.invoke(IpcChannels.SettingsSet, key, value),
  closeSettingsWindow: (): Promise<void> =>
    ipcRenderer.invoke(IpcChannels.SettingsWindowClose),
  setWatcherPaused: (paused: boolean): Promise<void> =>
    ipcRenderer.invoke(IpcChannels.WatcherSetPaused, paused),
  isWatcherPaused: (): Promise<boolean> => ipcRenderer.invoke(IpcChannels.WatcherIsPaused),
  hideHistory: (): Promise<void> => ipcRenderer.invoke(IpcChannels.HistoryHide),
  onClippingsChanged: (callback: () => void): (() => void) => {
    const listener = (): void => callback()
    ipcRenderer.on(IpcChannels.ClippingsChanged, listener)
    return () => {
      ipcRenderer.removeListener(IpcChannels.ClippingsChanged, listener)
    }
  }
}

contextBridge.exposeInMainWorld('marpic', api)
