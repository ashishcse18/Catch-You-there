import Constants from 'expo-constants'
import * as Secure from 'expo-secure-store'
import * as Crypto from 'expo-crypto'
import * as Device from 'expo-device'
import * as Battery from 'expo-battery'
import * as Tasks from 'expo-task-manager'
import * as Location from 'expo-location'
import * as Notifications from 'expo-notifications'
import * as Sharing from 'expo-sharing'
import { File, Paths } from 'expo-file-system'
import { AppState } from 'react-native'
import NetInfo from '@react-native-community/netinfo'
import { Client } from '@stomp/stompjs'
import axios from 'axios'
import { canUpload, Fix, nextDelay, Data } from './model'

const url = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '')
export const live = !!(url?.startsWith('https://') && Constants.expoConfig?.extra?.mapsConfigured && process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID?.trim())
const auth = () =>
  (require('@react-native-firebase/auth') as typeof import('@react-native-firebase/auth')).default()
let confirmation: Awaited<ReturnType<ReturnType<typeof auth>['signInWithPhoneNumber']>> | undefined
const allowed = () => {
  const u = auth().currentUser
  return !!(u && (u.emailVerified || u.phoneNumber))
}
export function session(cb: (ready: boolean) => void) {
  return auth().onIdTokenChanged(() => cb(allowed()))
}
export async function login(method: string, value = '', password = '', name = '') {
  const a = auth()
  if (method === 'phone') {
    confirmation = await a.signInWithPhoneNumber(value)
    return 'code'
  }
  if (method === 'code') {
    if (!confirmation) throw Error('Request another code.')
    await confirmation.confirm(value)
  }
  if (method === 'google') {
    const { GoogleSignin } =
      require('@react-native-google-signin/google-signin') as typeof import('@react-native-google-signin/google-signin')
    GoogleSignin.configure({ webClientId: process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID })
    await GoogleSignin.hasPlayServices()
    const token = (await GoogleSignin.signIn()).data?.idToken
    if (!token) return 'login'
    const { GoogleAuthProvider } = require('@react-native-firebase/auth')
    await a.signInWithCredential(GoogleAuthProvider.credential(token))
  }
  if (method === 'reset') {
    await a.sendPasswordResetEmail(value)
    return 'sent'
  }
  if (method === 'register') {
    const { user } = await a.createUserWithEmailAndPassword(value, password)
    await user.updateProfile({ displayName: name })
    await user.sendEmailVerification()
    return 'verify'
  }
  if (method === 'login') await a.signInWithEmailAndPassword(value, password)
  if (method === 'verify') {
    await a.currentUser?.reload()
    await a.currentUser?.getIdToken(true)
  }
  if (!allowed()) return 'verify'
  return 'ready'
}
const key = 'livetrack.key'
export const clearPending = () => Secure.deleteItemAsync('livetrack.pending')
async function headers() {
  if (!url?.startsWith('https://')) throw Error('Set an HTTPS API address.')
  const token = await auth().currentUser?.getIdToken()
  const proof = await Secure.getItemAsync(key)
  if (!token || !proof) throw Error('Sign in again.')
  return { Authorization: 'Bearer ' + token, 'X-Device-Key': proof }
}
export async function api<T = unknown>(path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  const remove = path.startsWith('-')
  const r = await axios.request<T>({
    url: url + '/api/' + (remove ? path.slice(1) : path),
    method: remove ? 'DELETE' : body === undefined ? 'GET' : 'POST',
    headers: await headers(),
    data: body,
    signal,
    timeout: 12000,
  })
  return r.data
}
export async function register(push = false) {
  if (!(await Secure.getItemAsync(key))) {
    const bytes = await Crypto.getRandomBytesAsync(32)
    await Secure.setItemAsync(key, Array.from(bytes, (x) => x.toString(16).padStart(2, '0')).join(''))
  }
  await Notifications.setNotificationChannelAsync('default', {
    name: 'LiveTrack',
    importance: Notifications.AndroidImportance.HIGH,
  })
  const granted = push
    ? await Notifications.requestPermissionsAsync()
    : await Notifications.getPermissionsAsync()
  const token = granted.granted
    ? await Notifications.getDevicePushTokenAsync()
        .then((t) => String(t.data))
        .catch(() => null)
    : null
  await api('register', {
    name: Device.deviceName || 'My Android',
    model: Device.modelName || 'Android',
    push: token,
  })
  if (push && !token) throw Error('Push notifications are unavailable on this device.')
  await flushStop()
}
const task = 'livetrack.active'
const settings = 'livetrack.sharing'
let watch: Location.LocationSubscription | undefined
let epoch = 0,
  last = 0,
  pending: Fix | undefined,
  newest = 0
const uploads = new Set<AbortController>()
export async function permission() {
  const result = await Location.requestForegroundPermissionsAsync()
  if (!result.granted) throw Error('Location is off. Allow it in Android settings to continue.')
  if (!(await Location.hasServicesEnabledAsync())) throw Error('Turn on device location first.')
}
async function fix(loc: Location.LocationObject): Promise<Fix> {
  const { latitude: lat, longitude: lng, accuracy, altitude, speed, heading } = loc.coords
  const power = await Battery.getBatteryLevelAsync().catch(() => -1)
  return {
    lat,
    lng,
    accuracy: accuracy ?? undefined,
    altitude: altitude ?? undefined,
    speed: speed ?? undefined,
    heading: heading ?? undefined,
    battery: power < 0 ? undefined : Math.round(power * 100),
    recordedAt: new Date(loc.timestamp).toISOString(),
  }
}
export async function getFix() {
  await permission()
  return fix(await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }))
}
async function publish(point: Fix, generation: number) {
  const enabled = await Secure.getItemAsync(settings)
  const gps = await Location.getForegroundPermissionsAsync()
  const time = Date.parse(point.recordedAt)
  if (!enabled || generation !== epoch || time < newest || !canUpload(true, gps.granted, time)) return
  const session = JSON.parse(enabled)
  if (session.uid !== auth().currentUser?.uid || (session.until && Date.parse(session.until) <= Date.now())) return
  if (session.background && !(await Location.getBackgroundPermissionsAsync()).granted) return
  if (generation !== epoch || time < newest) return
  newest = time
  pending = undefined
  const abort = new AbortController()
  uploads.add(abort)
  try {
    await api('position', point, abort.signal)
  } catch (error) {
    if (generation !== epoch || abort.signal.aborted) return
    if (time === newest) pending = point
    if (axios.isAxiosError(error) && error.response?.status === 401) await stop()
  } finally {
    uploads.delete(abort)
  }
}
async function capture(loc: Location.LocationObject) {
  const generation = epoch
  const raw = await Secure.getItemAsync(settings)
  if (!raw || epoch !== generation) return
  const { seconds, uid, until } = JSON.parse(raw)
  if (until && Date.parse(until) <= Date.now()) {
    await stop(true)
    return
  }
  if (uid !== auth().currentUser?.uid) return
  if (loc.timestamp - last < nextDelay(loc.coords.speed, seconds)) return
  last = loc.timestamp
  await publish(await fix(loc), generation)
}
if (live)
  Tasks.defineTask<{ locations: Location.LocationObject[] }>(task, async ({ data, error }) => {
    if (error || !data?.locations?.length) return
    await capture(data.locations[data.locations.length - 1])
  })
export async function stop(pendingStop = false) {
  epoch++
  watch?.remove()
  watch = undefined
  last = 0
  pending = undefined
  newest = 0
  for (const upload of uploads) upload.abort()
  uploads.clear()
  await Secure.deleteItemAsync(settings)
  if (pendingStop && auth().currentUser)
    await Secure.setItemAsync('livetrack.pending', auth().currentUser!.uid)
  if (await Location.hasStartedLocationUpdatesAsync(task).catch(() => false))
    await Location.stopLocationUpdatesAsync(task)
}
async function flushStop() {
  const uid = await Secure.getItemAsync('livetrack.pending')
  if (uid && uid === auth().currentUser?.uid) {
    await api('sharing', { active: false, days: 0, alerts: false })
    await Secure.deleteItemAsync('livetrack.pending')
  }
}
export async function start(background = false, seconds = 15, until?: string) {
  await permission()
  if (background) {
    if (!(await Notifications.requestPermissionsAsync()).granted)
      throw Error('Allow notifications to keep sharing visible.')
    if (!(await Location.requestBackgroundPermissionsAsync()).granted)
      throw Error('Background location was not enabled.')
  }
  await stop()
  const generation = epoch
  await Secure.setItemAsync(
    settings,
    JSON.stringify({ seconds, background, until, uid: auth().currentUser?.uid }),
  )
  const options = {
    accuracy: Location.Accuracy.High,
    timeInterval: seconds * 1000,
    distanceInterval: 0,
  }
  try {
    if (background)
      await Location.startLocationUpdatesAsync(task, {
        ...options,
        foregroundService: {
          notificationTitle: 'LiveTrack is sharing your location',
          notificationBody: 'Tap to open LiveTrack and stop sharing.',
          killServiceOnDestroy: true,
        },
      })
    else {
      const sub = await Location.watchPositionAsync(options, (l) => {
        if (generation === epoch && AppState.currentState === 'active') void capture(l)
      })
      if (generation !== epoch) sub.remove()
      else watch = sub
    }
  } catch (e) {
    await stop()
    throw e
  }
}
export async function restore() {
  const raw = await Secure.getItemAsync(settings)
  if (!raw) return
  const s = JSON.parse(raw)
  if (s.uid !== auth().currentUser?.uid || !(await Location.getForegroundPermissionsAsync()).granted) {
    await stop(true)
    return
  }
  const state = await api<Data>('state')
  const device = state.devices.find((d) => d.id === state.device)
  if (!device?.active || device.paused) {
    await stop()
    return
  }
  if (s.background && !(await Location.getBackgroundPermissionsAsync()).granted) {
    await stop(true)
    return
  }
  await start(s.background, s.seconds, device.activeUntil)
}
export function connect(refresh: () => void, failed: () => void) {
  const client = new Client({
    brokerURL: url!.replace(/^https:/, 'wss:') + '/ws',
    reconnectDelay: 8000,
    forceBinaryWSFrames: true,
    appendMissingNULLonIncoming: true,
    beforeConnect: async () => {
      client.connectHeaders = await headers()
    },
    onConnect: () => {
      client.subscribe('/user/queue/refresh', refresh)
      refresh()
    },
  })
  client.activate()
  async function reconnect() {
    try {
      await flushStop()
      if (pending) await publish(pending, epoch)
      refresh()
    } catch {
      failed()
    }
  }
  const network = NetInfo.addEventListener((n) => {
    if (n.isConnected === false) failed()
    else if (n.isConnected) void reconnect()
  })
  const app = AppState.addEventListener('change', (s) => {
    if (s === 'active') void reconnect()
  })
  const received = Notifications.addNotificationReceivedListener(refresh)
  return () => {
    network()
    app.remove()
    received.remove()
    void client.deactivate()
  }
}
export async function logout() {
  await stop()
  await auth().signOut()
  await Secure.deleteItemAsync(key)
  await Secure.deleteItemAsync('livetrack.pending')
}
export async function saveFile(csv: string) {
  const file = new File(Paths.cache, 'livetrack.csv')
  file.create({ overwrite: true })
  file.write(csv)
  try {
    await Sharing.shareAsync(file.uri, { mimeType: 'text/csv' })
  } finally {
    file.delete()
  }
}
