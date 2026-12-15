import { Linking } from 'react-native'
export type Geo = { lat: number; lng: number }
export function directions(p: Geo) {
  void Linking.openURL('https://www.google.com/maps/dir/?api=1&destination=' + p.lat + ',' + p.lng)
}
export type Fix = Geo & {
  recordedAt: string
  accuracy?: number
  battery?: number
  altitude?: number
  speed?: number
  heading?: number
  place?: string
}
export type Named = { id: string; name: string }
export type Member = Named &
  Partial<Fix> & {
    ownerId?: string
    expiresAt?: string
    allowHistory?: boolean
    allowAlerts?: boolean
    photo?: number
    tint?: string
    active?: boolean
    paused?: boolean
    activeUntil?: string
    historyDays?: number
    alerts?: boolean
    model?: string
    lastSeen?: string
  }
export type Zone = Named & Geo & { radius: number; enabled: boolean }
export type Data = {
  uid: string
  device: string
  name: string
  devices: Member[]
  people: Member[]
  viewers: Member[]
  circles: (Named & { ownerId: string })[]
  members: { memberId: string; circleId: string; name: string }[]
  requests: (Named & { circle?: string })[]
  zones: Zone[]
  notifications: { id: string; body: string; createdAt: string; readAt?: string }[]
  contacts: Named[]
  emergencies: (Named & Geo & { createdAt: string; expiresAt: string })[]
}
export type Coords = Member & Geo
export function hasFix(p?: Member): p is Coords {
  return typeof p?.lat === 'number' && typeof p.lng === 'number'
}
export function age(p: Member) {
  return p.recordedAt ? Math.max(0, (Date.now() - Date.parse(p.recordedAt)) / 1000) : Infinity
}
export function when(time?: string) {
  if (!time) return 'No updates yet'
  const seconds = age({ id: '', name: '', recordedAt: time })
  if (seconds < 60) return 'Just now'
  if (seconds < 3600) return Math.floor(seconds / 60) + ' min ago'
  if (seconds < 86400) return Math.floor(seconds / 3600) + ' hr ago'
  return Math.floor(seconds / 86400) + ' days ago'
}
export function meters(a: Geo, b: Geo) {
  const r = Math.PI / 180
  return (
    12742000 *
    Math.asin(
      Math.min(
        1,
        Math.sqrt(
          Math.sin(((a.lat - b.lat) * r) / 2) ** 2 +
            Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((a.lng - b.lng) * r) / 2) ** 2,
        ),
      ),
    )
  )
}
export const liveNow = (p: Member) => age(p) < 120 && hasFix(p)
export const colors = ['#6156f3', '#ef8150', '#159b9c', '#df5696', '#4383ea']
export const empty: Data = {
  uid: '',
  device: '',
  name: '',
  devices: [],
  people: [],
  viewers: [],
  circles: [],
  members: [],
  requests: [],
  zones: [],
  notifications: [],
  contacts: [],
  emergencies: [],
}
export function expires(m: Member) {
  return m.expiresAt != null && Date.parse(m.expiresAt) <= Date.now()
}
export function nextDelay(speed: number | null, seconds: number) {
  return 1000 * (speed != null && speed >= 1 ? seconds : Math.max(60, seconds * 3))
}
export function canUpload(enabled: boolean, allowed: boolean, time: number, now = Date.now()) {
  return enabled && allowed && time <= now + 15000 && now - time < 175000
}
