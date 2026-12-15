import { create } from 'zustand'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { api, live, stop, start, permission, clearPending } from './platform'
import { example, simulate } from './demo'
import { Data, empty, expires, Member, Geo, Fix } from './model'

export const tabs = ['Map', 'Connections', 'History', 'Alerts', 'Profile'] as const
export type Tab = (typeof tabs)[number]
type State = {
  data: Data
  tab: Tab
  sheet: string
  circle: string
  selected: string
  focus?: Member
  dark: boolean
  offline: boolean
  busy: boolean
  message: string
  seconds: number
  background: boolean
  erased: boolean
  link: string
  token: string
  route?: Fix[]
  routeOwner?: string
  pin?: Geo
  pick?: boolean
  showRoute?: boolean
}
export const useStore = create<State>(() => ({
  data: live ? empty : example(),
  tab: 'Map',
  sheet: '',
  circle: live ? '@devices' : 'family',
  selected: '',
  dark: false,
  offline: false,
  busy: false,
  message: '',
  seconds: 15,
  background: false,
  erased: false,
  link: '',
  token: '',
}))
export const set = useStore.setState,
  read = useStore.getState
export const open = (sheet: string) => set({ sheet })
export const close = () => set({ sheet: '', selected: '' })
export const navigate = (tab: Tab) =>
  set({
    tab,
    sheet: '',
    selected: '',
    showRoute: false,
    pick: false,
    focus: undefined,
    ...(tab === 'History' ? {} : { route: [], routeOwner: '' }),
  })
export function detail(p: Member) {
  set({ selected: p.id, sheet: 'Details', focus: { ...p } })
}
export function me(d: Data): Member {
  const device = d.devices.find((p) => p.id === d.device)
  return { ...device, id: d.device, name: d.name, ownerId: d.uid }
}
export const everyone = (d: Data) => [
  ...(me(d).model === 'LiveTrack Web' ? [] : [me(d)]),
  ...d.people.filter((p) => !expires(p)),
]
export function selectedPerson(s: State) {
  return [...everyone(s.data), ...s.data.devices].find((p) => p.id === s.selected)
}
let timer: ReturnType<typeof setTimeout>
export function toast(message: string) {
  clearTimeout(timer)
  set({ message })
  timer = setTimeout(() => set({ message: '' }), 3600)
}
export function problem(e: any) {
  return e?.response?.status === 401
    ? 'Session expired. Please sign in again.'
    : e?.response?.status === 429
      ? 'Too many attempts. Try again in a minute.'
      : e?.response?.status === 400
        ? 'Check the details or request a new invitation.'
        : e?.code?.startsWith('auth/')
          ? 'Sign-in failed. Check your details and try again.'
          : e?.isAxiosError
            ? 'Unable to reach LiveTrack. Check your connection.'
            : e?.message || 'Something went wrong. Try again.'
}
export async function job(fn: () => Promise<unknown>) {
  if (read().busy) return
  set({ busy: true })
  try {
    await fn()
  } catch (e) {
    toast(problem(e))
  } finally {
    set({ busy: false })
  }
}
let version = 0
export function lost() {
  version++
  set((s) => ({
    offline: true,
    route: [],
    focus: undefined,
    showRoute: false,
    data: { ...s.data, people: [], emergencies: [] },
  }))
}
export async function refresh() {
  if (!live) return
  const id = ++version
  try {
    const data = await api<Data>('state')
    if (id !== version) return
    if (!me(data).active || me(data).paused) await stop()
    if (id === version) {
      const state = read(),
        key = state.focus?.id
      const unavailable =
        key && key !== 'trip' && ![...data.people, ...data.devices].some((p) => p.id === key)
      const expiredTrip =
        state.routeOwner &&
        state.routeOwner !== data.device &&
        !data.people.some((p) => p.id === state.routeOwner && p.allowHistory)
      set({
        data,
        offline: false,
        ...(unavailable ? { focus: undefined } : {}),
        ...(expiredTrip ? { route: [], focus: undefined, showRoute: false } : {}),
      })
    }
  } catch (e: any) {
    if (id === version) {
      lost()
      if (e.response?.status === 401) {
        await stop()
        set({ data: empty })
      }
    }
  }
}
export async function update(op: string, payload: any = {}) {
  const s = read()
  const current = me(s.data)
  if (
    current.paused &&
    ((op === 'sharing' && payload.active) ||
      (op === 'answer' && payload.accept) ||
      (op === 'sos' && payload.live))
  )
    throw Error('Resume or stop sharing first.')
  if (current.activeUntil && op === 'sharing' && payload.active)
    throw Error('Stop the temporary SOS session before changing settings.')
  if (!live) {
    set({ data: simulate(s.data, op, payload), erased: s.erased || op === '-history' })
    return
  }
  const enable =
    op === 'resume' ||
    (op === 'sharing' && payload.active) ||
    (op === 'answer' && payload.accept) ||
    (op === 'sos' && payload.live)
  const disable = op === 'sharing' && !payload.active
  if (enable) await permission()
  if (op === 'pause') await stop(true)
  if (disable) {
    await stop(true)
    set({
      data: {
        ...s.data,
        viewers: [],
        devices: s.data.devices.map((d) =>
          d.id === s.data.device ? { ...d, active: false, lat: undefined, lng: undefined } : d,
        ),
      },
    })
  }
  await api(op, payload)
  if (disable || op === 'pause') await clearPending()
  if (enable) {
    const until =
      op === 'sos' && (!current.active || current.activeUntil)
        ? new Date(Date.now() + 900000).toISOString()
        : op === 'resume'
          ? current.activeUntil
          : undefined
    try {
      await start(s.background, s.seconds, until)
    } catch (e) {
      await stop(true)
      await api('sharing', { active: false, days: current.historyDays || 0, alerts: false })
        .then(clearPending)
        .catch(() => {})
      await refresh()
      throw e
    }
  }
  await refresh()
}
export async function preferences() {
  const raw = await AsyncStorage.getItem('preferences')
  if (raw) {
    const { dark, seconds, background } = JSON.parse(raw)
    set({ dark, seconds, background })
  }
}
export function prefer(p: Partial<Pick<State, 'dark' | 'seconds' | 'background'>>) {
  set(p)
  const { dark, seconds, background } = read()
  void AsyncStorage.setItem('preferences', JSON.stringify({ dark, seconds, background }))
}
