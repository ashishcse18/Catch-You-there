import React, { useRef, useState, useEffect } from 'react'
import { Image, PanResponder, Platform, View, StyleSheet, Linking } from 'react-native'
import Svg, { Polyline } from 'react-native-svg'
import { Geo, hasFix, Member, Zone } from './model'
import { T, Tap, center } from './ui'
import { Pin } from './Pin'
import { detail, useStore } from './store'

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
export const point = (g: Geo) => ({
  x: (((g.lng + 180) / 360) * 8192 - 1308) * 768,
  y: (((1 - Math.asinh(Math.tan((g.lat * Math.PI) / 180)) / Math.PI) / 2) * 8192 - 3164) * 768,
})
const position = (x: number, y: number) => ({
  lng: ((x / 768 + 1308) / 8192) * 360 - 180,
  lat: (Math.atan(Math.sinh(Math.PI * (1 - (2 * (y / 768 + 3164)) / 8192))) * 180) / Math.PI,
})
const initial = point({ lat: 37.775, lng: -122.426 })
export default function MapBase(props: MapProps) {
  const { width: w, height: h, people, self, focus, path, zoom, zones, geo, layer } = props
  const dark = useStore((s) => s.dark)
  const [at, move] = useState(initial),
    [z, setZ] = useState(0)
  const pixels = Math.min(
    1.4,
    Math.max(0.2, Math.min((w - 2 * (props.inset || 0) - 100) / 1035, (h - 148) / 475)),
  )
  const s = Math.max(w / 3840, h / 3840, pixels * Math.pow(1.32, Math.max(-3, Math.min(6, z + zoom))))
  const clamp = (n: number, b: number) => Math.min(3840 - b, Math.max(b, n))
  const ax = clamp(at.x, w / (2 * s)),
    ay = clamp(at.y, h / (2 * s))
  const left = w / 2 - ax * s,
    top = h / 2 - ay * s
  const screen = (g: Geo) => {
    const p = point(g)
    return { x: left + p.x * s, y: top + p.y * s }
  }
  useEffect(() => {
    if (hasFix(focus)) {
      move(point(focus))
      setZ(1)
    } else {
      move(initial)
      setZ(0)
    }
  }, [focus])
  useEffect(() => {
    geo?.(position(ax, ay))
  }, [ax, ay, geo])
  const origin = useRef({ x: 0, y: 0, dist: 0, z: 0 })
  const pinch = (a: any[]) =>
    a.length === 2 ? Math.hypot(a[0].pageX - a[1].pageX, a[0].pageY - a[1].pageY) : 0
  const pan = PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) + Math.abs(g.dy) > 4,
    onPanResponderGrant: (e) => {
      origin.current = { x: ax, y: ay, dist: pinch(e.nativeEvent.touches as any), z }
    },
    onPanResponderMove: (e, g) => {
      const a = origin.current,
        dist = pinch(e.nativeEvent.touches as any)
      if (dist && a.dist) setZ(a.z + Math.log(dist / a.dist) / Math.log(1.32))
      else move({ x: a.x - g.dx / s, y: a.y - g.dy / s })
    },
  })
  const wheel =
    Platform.OS === 'web'
      ? { onWheel: (e: any) => setZ((t) => Math.min(5, Math.max(-2, t - e.deltaY * 0.002))) }
      : {}
  return (
    <View
      style={[
        StyleSheet.absoluteFill,
        { overflow: 'hidden', backgroundColor: dark ? '#242e44' : '#eaeaf0' },
      ]}
      {...pan.panHandlers}
      {...wheel}
    >
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Image
          source={dark ? require('../assets/night.png') : require('../assets/day.png')}
          style={{ position: 'absolute', left, top, width: 3840 * s, height: 3840 * s }}
          resizeMode="stretch"
        />
      </View>
      {s < 0.52 &&
        [
          { lat: 37.798, lng: -122.432, name: 'Marina District' },
          { lat: 37.77, lng: -122.445, name: 'Haight-Ashbury' },
          { lat: 37.749, lng: -122.427, name: 'Noe Valley' },
          { lat: 37.791, lng: -122.4, name: 'Downtown' },
        ].map((label) => {
          const { x, y } = screen(label)
          if (
            people
              .filter(hasFix)
              .some((m) => Math.abs(screen(m).x - x) < 77 && Math.abs(screen(m).y - y) < 58)
          )
            return null
          return (
            <View
              pointerEvents="none"
              key={label.name}
              style={[center, { position: 'absolute', top: y - 8, left: x - 65, width: 130 }]}
            >
              <T
                color={dark ? '#C0CAE1' : '#687690'}
                size={11}
                w={3}
                style={{ textShadowColor: dark ? '#202735' : '#fff', textShadowRadius: 4 }}
              >
                {label.name}
              </T>
            </View>
          )
        })}
      {layer &&
        zones
          .filter((z) => z.enabled)
          .map((zone) => {
            const { x, y } = screen(zone),
              r = (zone.radius * s) / 5
            return (
              <View
                key={zone.id}
                style={[
                  center,
                  {
                    position: 'absolute',
                    left: x - r,
                    top: y - r,
                    width: 2 * r,
                    height: 2 * r,
                    borderWidth: 1.5,
                    borderColor: '#7960ed',
                    borderRadius: r,
                    backgroundColor: '#7156ec26',
                  },
                ]}
              >
                <T size={12}>{zone.name}</T>
              </View>
            )
          })}
      {!!path.length && (
        <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
          <Polyline
            points={path
              .map((g) => {
                const p = screen(g)
                return p.x + ',' + p.y
              })
              .join(' ')}
            stroke="#fff"
            strokeWidth={8}
            fill="none"
          />
          <Polyline
            points={path
              .map((g) => {
                const p = screen(g)
                return p.x + ',' + p.y
              })
              .join(' ')}
            stroke="#664ff5"
            strokeWidth={5}
            fill="none"
          />
        </Svg>
      )}
      {people.filter(hasFix).map((p) => {
        const { x, y } = screen(p),
          own = self === p.id
        return (
          <View key={p.id} style={{ position: 'absolute', left: x - 47, top: y - 57 }}>
            {own && (
              <View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  left: -14,
                  top: -11,
                  height: 122,
                  width: 122,
                  borderRadius: 70,
                  backgroundColor: '#6355ff1a',
                  borderWidth: 1.3,
                  borderColor: '#6355ff60',
                }}
              />
            )}
            <Pin p={p} self={own} act={() => detail(p)} />
          </View>
        )
      })}
      <Tap
        label="Map attribution"
        onPress={() => Linking.openURL('https://www.openstreetmap.org/copyright')}
        style={{
          position: 'absolute',
          right: 4,
          bottom: 3,
          paddingHorizontal: 4,
          borderRadius: 4,
          backgroundColor: '#FFFFFFD9',
        }}
      >
        <T size={9} color="#58657d">
          OpenFreeMap · OpenMapTiles · © OpenStreetMap
        </T>
      </Tap>
    </View>
  )
}
