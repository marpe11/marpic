import type { MarpicApi } from '../shared/types'

declare global {
  interface Window {
    marpic: MarpicApi
  }
}

export {}
