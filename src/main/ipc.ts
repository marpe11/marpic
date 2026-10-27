import { ipcMain } from 'electron'
import { IpcChannels } from '../shared/ipc-channels'
import type { ClipboardManager } from './clipboard/manager'
import { readBlobAsDataUrl, deleteBlob } from './storage/blobs'
import {
  assignToCollection,
  clearHistory,
  createCollection,
  deleteClipping,
  deleteCollection,
  getClipping,
  listClippings,
  listClippingsFiltered,
  listCollectionsWithCounts,
  listSourceApps,
  listTypeFacets,
  renameCollection,
  searchClippings,
  toggleFavorite
} from './storage/db'
import { getAllSettings, setSetting } from './storage/settings'
import { applyLaunchAtLogin } from './launchAtLogin'
import { startScreenshotCapture } from './screenshot'
import { reregisterShortcuts } from './shortcuts'
import { updateTrayShortcuts } from './tray'
import { broadcastClippingsChanged, hideHistoryWindow, setPinned } from './windows/historyWindow'
import { closeSettingsWindow } from './windows/settingsWindow'
import type {
  AppFacet,
  Clipping,
  ClippingFilter,
  Collection,
  CollectionWithCount,
  MarpicSettings,
  ShortcutConfig,
  TypeFacet
} from '../shared/types'

export function registerIpcHandlers(manager: ClipboardManager): void {
  ipcMain.handle(IpcChannels.ClippingsList, (_event, limit?: number): Clipping[] => {
    return listClippings(limit)
  })

  ipcMain.handle(
    IpcChannels.ClippingsListFiltered,
    (_event, filter: ClippingFilter): Clipping[] => {
      return listClippingsFiltered(filter ?? {})
    }
  )

  ipcMain.handle(IpcChannels.ClippingsSearch, (_event, query: string): Clipping[] => {
    return searchClippings(query ?? '')
  })

  ipcMain.handle(IpcChannels.ClippingsDelete, (_event, id: number): void => {
    const removed = deleteClipping(id)
    if (removed) {
      deleteBlob(removed.blobPath)
      broadcastClippingsChanged()
    }
  })

  ipcMain.handle(IpcChannels.ClippingsToggleFavorite, (_event, id: number): Clipping | null => {
    const clipping = toggleFavorite(id)
    broadcastClippingsChanged()
    return clipping
  })

  ipcMain.handle(
    IpcChannels.ClippingsCopy,
    async (_event, id: number, asPlainText?: boolean): Promise<void> => {
      await manager.copyClipping(id, asPlainText === true)
    }
  )

  ipcMain.handle(IpcChannels.ClippingsClear, (): void => {
    const removed = clearHistory()
    for (const clipping of removed) {
      deleteBlob(clipping.blobPath)
    }
    broadcastClippingsChanged()
  })

  ipcMain.handle(IpcChannels.ClippingsGetBlob, (_event, id: number): string | null => {
    const clipping = getClipping(id)
    if (!clipping?.blobPath) return null
    return readBlobAsDataUrl(clipping.blobPath)
  })

  ipcMain.handle(IpcChannels.ClippingsApps, (): AppFacet[] => listSourceApps())

  ipcMain.handle(IpcChannels.ClippingsTypes, (): TypeFacet[] => listTypeFacets())

  ipcMain.handle(IpcChannels.CollectionsList, (): CollectionWithCount[] => {
    return listCollectionsWithCounts()
  })

  ipcMain.handle(IpcChannels.CollectionsCreate, (_event, name: string): Collection => {
    return createCollection(name)
  })

  ipcMain.handle(IpcChannels.CollectionsRename, (_event, id: number, name: string): void => {
    renameCollection(id, name)
    broadcastClippingsChanged()
  })

  ipcMain.handle(IpcChannels.CollectionsDelete, (_event, id: number): void => {
    deleteCollection(id)
    broadcastClippingsChanged()
  })

  ipcMain.handle(
    IpcChannels.CollectionsAssign,
    (_event, clippingId: number, collectionId: number | null): void => {
      assignToCollection(clippingId, collectionId)
      broadcastClippingsChanged()
    }
  )

  ipcMain.handle(IpcChannels.SettingsGet, (): MarpicSettings => getAllSettings())

  ipcMain.handle(
    IpcChannels.SettingsSet,
    <K extends keyof MarpicSettings>(_event: unknown, key: K, value: MarpicSettings[K]): void => {
      setSetting(key, value)
      if (key === 'pinned') setPinned(value as boolean)
      if (key === 'launchAtLogin') applyLaunchAtLogin(value as boolean)
      if (key === 'historyLimit' || key === 'historyDays') manager.applyEviction()
      if (key === 'shortcuts') {
        const config = value as ShortcutConfig
        reregisterShortcuts(config)
        updateTrayShortcuts(config)
      }
      broadcastClippingsChanged()
    }
  )

  ipcMain.handle(IpcChannels.SettingsWindowClose, (): void => {
    closeSettingsWindow()
  })

  ipcMain.handle(IpcChannels.WatcherSetPaused, (_event, paused: boolean): void => {
    manager.setPaused(paused === true)
  })

  ipcMain.handle(IpcChannels.WatcherIsPaused, (): boolean => manager.isPaused())

  ipcMain.handle(IpcChannels.HistoryHide, (): void => {
    hideHistoryWindow()
  })

  ipcMain.handle(IpcChannels.ScreenshotStart, async (): Promise<void> => {
    await startScreenshotCapture()
  })
}
