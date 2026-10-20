import { ipcMain } from 'electron'
import { IpcChannels } from '../shared/ipc-channels'
import {
  deleteClipping,
  listClippings,
  searchClippings,
  toggleFavorite
} from './storage/db'
import { openOverlays, closeOverlays } from './windows/overlayWindows'
import type { Clipping } from '../shared/types'

export function registerIpcHandlers(): void {
  ipcMain.handle(IpcChannels.ClippingsList, (_event, limit?: number): Clipping[] => {
    return listClippings(limit)
  })

  ipcMain.handle(IpcChannels.ClippingsSearch, (_event, query: string): Clipping[] => {
    return searchClippings(query ?? '')
  })

  ipcMain.handle(IpcChannels.ClippingsDelete, (_event, id: number): void => {
    deleteClipping(id)
  })

  ipcMain.handle(IpcChannels.ClippingsToggleFavorite, (_event, id: number): Clipping | null => {
    return toggleFavorite(id)
  })

  ipcMain.handle(IpcChannels.ScreenshotStart, (): void => {
    openOverlays()
  })

  ipcMain.handle(IpcChannels.OverlayClose, (): void => {
    closeOverlays()
  })
}
