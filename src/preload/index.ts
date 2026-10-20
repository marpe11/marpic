import { contextBridge, ipcRenderer } from 'electron'
import { IpcChannels } from '../shared/ipc-channels'
import type { Clipping, MarpicApi } from '../shared/types'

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
  closeOverlays: (): Promise<void> => ipcRenderer.invoke(IpcChannels.OverlayClose)
}

contextBridge.exposeInMainWorld('marpic', api)
