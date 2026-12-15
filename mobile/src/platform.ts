import type { Fix } from './model'
export const live: boolean = false
export const clearPending = async () => {}
export const login = async (method: string, value = '', password = '', name = ''): Promise<string> => ''
export const register = async (push = false) => {}
export const logout = async () => {}
export const stop = async (pending = false) => {}
export const start = async (background = false, seconds = 15, until?: string) => {}
export const permission = async () => {}
export const getFix = async (): Promise<Fix> => {
  throw Error('Demo mode')
}
export const api = async <T = unknown>(path: string, body?: unknown): Promise<T> => {
  throw Error('Only available in the Android build.')
}
export function connect(refresh: () => void, failed: () => void) {
  return () => {}
}
export const session = (callback: (ready: boolean) => void) => () => {}
export const restore = async () => {}
export async function saveFile(csv: string) {
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
  const a = document.createElement('a')
  a.href = url
  a.download = 'livetrack.csv'
  a.click()
  URL.revokeObjectURL(url)
}
