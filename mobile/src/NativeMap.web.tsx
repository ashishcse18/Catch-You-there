import { useEffect, useRef, useState } from 'react'
import type * as Leaflet from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { Asset } from 'expo-asset'
import OfflineMap, { MapProps } from './MapBase'
import { hasFix, Geo, liveNow } from './model'
import { detail, useStore } from './store'
import { live } from './platform'

const xy = (p: Geo): [number, number] => [p.lat, p.lng]
const tiles = process.env.EXPO_PUBLIC_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
export default function WorldMap(props: MapProps) {
  const host = useRef<HTMLDivElement>(null)
  const [engine, init] = useState<typeof Leaflet>()
  const [map, ready] = useState<Leaflet.Map>()
  const [down, fail] = useState(false)
  const dark = useStore((s) => s.dark)
  const zoom = useRef(props.zoom)
  const fixes = props.people.filter(hasFix)
  const keys = fixes.map((p) => p.id).join(',')
  const { inset = 0, width, height, focus, path, geo } = props
  const pad = Math.min(inset, width / 3)
  useEffect(() => {
    init(require('leaflet'))
  }, [])
  useEffect(() => {
    if (!engine || !host.current || down) return
    const m = engine
      .map(host.current, { zoomControl: false, attributionControl: false, worldCopyJump: true })
      .setView([20, 78], 4)
    engine.control.attribution({ prefix: false }).addTo(m)
    const layer = engine.tileLayer(tiles, {
      maxZoom: 19,
      attribution:
        '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a> ' +
        (process.env.EXPO_PUBLIC_TILE_CREDIT || ''),
    })
    let ok = false,
      errors = 0
    layer.on('tileload', () => {
      ok = true
    })
    layer.on('tileerror', () => {
      if (!ok && ++errors >= 4) fail(true)
    })
    layer.addTo(m)
    ready(m)
    return () => {
      layer.off()
      m.remove()
    }
  }, [engine, down])
  useEffect(() => {
    if (!map || down) return
    map.invalidateSize()
    const points = [...fixes, ...path].map(xy)
    if (hasFix(focus) || points.length === 1) {
      const loc = hasFix(focus) ? xy(focus) : points[0]
      map.setView(loc, 16, { animate: false })
      map.panBy([-pad / 2, 0], { animate: false })
    } else if (points.length > 1)
      map.fitBounds(points, {
        paddingTopLeft: [pad + 55, 75],
        paddingBottomRight: [73, 60],
        maxZoom: 16,
        animate: false,
      })
    else map.setView([20, 78], 4)
  }, [map, keys, focus?.id, focus?.lat, focus?.lng, width, height, pad, path.length, down])
  useEffect(() => {
    if (!map || down) return
    const delta = props.zoom - zoom.current
    zoom.current = props.zoom
    if (delta) map.setZoom(map.getZoom() + delta)
  }, [map, props.zoom, down])
  useEffect(() => {
    if (!map || !geo || down) return
    const changed = () => {
      const p = map.getCenter().wrap()
      geo({ lat: p.lat, lng: p.lng })
    }
    changed()
    map.on('moveend', changed)
    return () => {
      map.off('moveend', changed)
    }
  }, [map, geo, down])
  useEffect(() => {
    if (!map || !engine || down) return
    const g = engine.layerGroup().addTo(map)
    if (path.length) engine.polyline(path.map(xy), { color: '#6248f6', weight: 5 }).addTo(g)
    if (props.layer)
      for (const z of props.zones.filter((z) => z.enabled))
        engine.circle(xy(z), { radius: z.radius, color: '#6954ef', weight: 2 }).addTo(g)
    for (const p of fixes) {
      const color = p.tint || '#6555ec'
      if (p.accuracy)
        engine.circle(xy(p), { radius: p.accuracy, color, weight: 1, interactive: false }).addTo(g)
      const body = document.createElement('div')
      body.style.cssText =
        'display:flex;flex-direction:column;align-items:center;gap:5px;filter:drop-shadow(0 3px 5px #15294d38)'
      const face = document.createElement('div')
      face.style.cssText =
        'display:grid;place-items:center;width:42px;height:42px;background:#fff;border-radius:50%;border:3px solid ' +
        color +
        ';color:' +
        color +
        ';font:bold 19px Arial;overflow:hidden'
      if (p.photo) {
        const img = document.createElement('img')
        img.src = Asset.fromModule(p.photo).uri
        img.width = 42
        img.height = 42
        face.append(img)
      } else face.textContent = p.model ? '▣' : p.name.charAt(0)
      const label = document.createElement('span')
      label.style.cssText =
        'white-space:nowrap;max-width:122px;overflow:hidden;text-overflow:ellipsis;border-radius:16px;padding:5px 10px;font:600 12px system-ui;color:#19213b;background:white'
      label.textContent =
        (p.model && p.name !== useStore.getState().data.name
          ? p.name
          : p.id === props.self
            ? 'You'
            : p.name.split(' ')[0]) + (liveNow(p) ? '' : ' · Last seen')
      body.append(face, label)
      engine
        .marker(xy(p), {
          title: p.name,
          icon: engine.divIcon({
            html: body,
            className: 'live-pin',
            iconSize: [104, 80],
            iconAnchor: [52, 25],
          }),
        })
        .on('click', () => detail(p))
        .addTo(g)
    }
    return () => {
      g.remove()
    }
  }, [map, engine, props, down])
  if (down && !live) return <OfflineMap {...props} />
  if (down)
    return <div style={{ padding: 40 }}>Map tiles unavailable. Check your connection and reload.</div>
  return (
    <div ref={host} style={{ position: 'absolute', inset: 0, zIndex: 0, background: '#dce6ed' }}>
      <style>
        {dark ? '.leaflet-tile-pane{filter:invert(.9) hue-rotate(180deg) saturate(.6)}' : ''}
      </style>
    </div>
  )
}
