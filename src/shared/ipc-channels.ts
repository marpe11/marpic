export const IpcChannels = {
  ClippingsList: 'clippings:list',
  ClippingsSearch: 'clippings:search',
  ClippingsDelete: 'clippings:delete',
  ClippingsToggleFavorite: 'clippings:toggleFavorite',
  ScreenshotStart: 'screenshot:start',
  OverlayClose: 'overlay:close'
} as const

export type IpcChannel = (typeof IpcChannels)[keyof typeof IpcChannels]
