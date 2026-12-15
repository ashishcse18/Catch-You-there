import type { Fix } from './model'
import { initializeApp } from 'firebase/app'
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  onAuthStateChanged,
  inMemoryPersistence,
  setPersistence,
} from 'firebase/auth'
import { Client } from '@stomp/stompjs'
import axios from 'axios'
const url = process.env.EXPO_PUBLIC_API_URL
export const live = !!(
  url?.startsWith('https://') && typeof window !== 'undefined' && url === window.location.origin &&
  process.env.EXPO_PUBLIC_FIREBASE_API_KEY?.trim() &&
  process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID?.trim() &&
  process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim() &&
  process.env.EXPO_PUBLIC_FIREBASE_APP_ID?.trim()
)
const auth = live
  ? getAuth(
      initializeApp({
        apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
        projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
        authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
        appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
      }),
    )
  : null
const ephemeral = auth ? setPersistence(auth, inMemoryPersistence) : Promise.resolve()
let proof = ''
function viewer() {
  if (!auth || !url || !url.startsWith('https://') || url !== window.location.origin)
    throw Error('Use the configured HTTPS LiveTrack site.')
  return auth
}
export const clearPending = async () => {}
export async function login(method: string, value = '', password = '', name = ''): Promise<string> {
  const a = viewer()
  await ephemeral
  if (method === 'reset') {
    await sendPasswordResetEmail(a, value)
    return 'sent'
  }
  if (method === 'google') await signInWithPopup(a, new GoogleAuthProvider())
  else await signInWithEmailAndPassword(a, value, password)
  if (!a.currentUser?.emailVerified) {
    await signOut(a)
    throw Error('Verify your email in the Android app first.')
  }
  return 'ready'
}
async function headers() {
  const user = viewer().currentUser
  if (!user?.emailVerified || !proof) throw Error('Sign in again.')
  return { Authorization: 'Bearer ' + (await user.getIdToken()), 'X-Device-Key': proof }
}
export async function register(push = false) {
  if (!proof)
    proof = Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) =>
      b.toString(16).padStart(2, '0'),
    ).join('')
  await api('register', { name: 'Web viewer', model: 'LiveTrack Web' })
}
export async function logout() {
  proof = ''
  await signOut(viewer())
}
export const stop = async (pending = false) => {}
export const start = async (background = false, seconds = 15, until?: string) => {}
export const permission = async () => {
  throw Error('Enable location on the Android phone itself.')
}
export const getFix = async (): Promise<Fix> => {
  throw Error('Use the Android app to send your location.')
}
export const api = async <T = unknown>(path: string, body?: unknown): Promise<T> => {
  const remove = path.startsWith('-')
  return (
    await axios.request<T>({
      url: '/api/' + (remove ? path.slice(1) : path),
      method: remove ? 'DELETE' : body === undefined ? 'GET' : 'POST',
      data: body,
      headers: await headers(),
      timeout: 12000,
    })
  ).data
}
export function connect(refresh: () => void, failed: () => void) {
  const client = new Client({
    brokerURL: 'wss://' + window.location.host + '/ws',
    reconnectDelay: 5000,
    beforeConnect: async () => {
      client.connectHeaders = await headers()
    },
    onConnect: () => {
      client.subscribe('/user/queue/refresh', refresh)
      refresh()
    },
  })
  client.activate()
  window.addEventListener('online', refresh)
  window.addEventListener('offline', failed)
  return () => {
    void client.deactivate()
    window.removeEventListener('online', refresh)
    window.removeEventListener('offline', failed)
  }
}
export const session = (callback: (ready: boolean) => void) =>
  auth ? onAuthStateChanged(auth, (u) => callback(!!u?.emailVerified)) : () => {}
export const restore = async () => {}
export async function saveFile(csv: string) {
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
  const a = document.createElement('a')
  a.href = url
  a.download = 'livetrack.csv'
  a.click()
  URL.revokeObjectURL(url)
}
