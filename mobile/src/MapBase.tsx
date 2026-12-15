import type { Geo, Member, Zone } from './model'

export type MapProps = {
  width: number
  height: number
  inset?: number
  people: Member[]
  self: string
  zones: Zone[]
  path: Geo[]
  focus?: Member
  zoom: number
  geo?: (g: Geo) => void
  layer: boolean
}
