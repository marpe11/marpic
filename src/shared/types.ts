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
  windowTitle: string | null
  createdAt: number
  favorite: boolean
  collectionId: number | null
  hash: string
}

export interface NewClipping {
  types: ClippingType[]
  content: string
  sourceApp?: string | null
  windowTitle?: string | null
  hash: string
}

export interface Collection {
  id: number
  name: string
  createdAt: number
}

export interface MarpicApi {
  listClippings: (limit?: number) => Promise<Clipping[]>
  searchClippings: (query: string) => Promise<Clipping[]>
  deleteClipping: (id: number) => Promise<void>
  toggleFavorite: (id: number) => Promise<Clipping | null>
  startScreenshot: () => Promise<void>
  closeOverlays: () => Promise<void>
}
