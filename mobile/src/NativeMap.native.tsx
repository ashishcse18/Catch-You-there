import { useRef, useEffect } from 'react'
import MapView, { Marker, Circle, Polyline, PROVIDER_GOOGLE } from 'react-native-maps'
import { StyleSheet } from 'react-native'
import { Geo, hasFix } from './model'
import { Pin } from './Pin'
import { MapProps } from './MapBase'
import { detail, useStore } from './store'
const coords = (g: Geo) => ({ latitude: g.lat, longitude: g.lng })
export default function NativeMap({ people, focus, self, zoom, zones, layer, geo, path }: MapProps) {
  const map = useRef<MapView>(null),
    previous = useRef(0),
    ready = useRef(false)
  const dark = useStore((s) => s.dark)
  const fixes = people.filter(hasFix)
  const fit = () => {
    if (hasFix(focus)) map.current?.animateCamera({ center: coords(focus), zoom: 16 })
    else if (fixes.length + path.length > 1)
      map.current?.fitToCoordinates([...fixes, ...path].map(coords), {
        edgePadding: { top: 120, right: 72, bottom: 140, left: 72 },
        animated: true,
      })
    else if (fixes[0]) map.current?.animateCamera({ center: coords(fixes[0]), zoom: 15 })
  }
  useEffect(() => {
    if (ready.current) fit()
  }, [focus?.id,focus?.lat,focus?.lng, fixes.map((p) => p.id).join(), path.length])
  useEffect(() => {
    const d = zoom - previous.current
    previous.current = zoom
    if (d)
      map.current
        ?.getCamera()
        .then((c) =>
          map.current?.animateCamera({ zoom: Math.max(2, Math.min(20, (c.zoom || 12) + d)) }),
        )
  }, [zoom])
  return (
    <MapView
      ref={map}
      style={StyleSheet.absoluteFill}
      provider={PROVIDER_GOOGLE}
      mapType={layer ? 'hybrid' : 'standard'}
      userInterfaceStyle={dark ? 'dark' : 'light'}
      toolbarEnabled={false}
      showsMyLocationButton={false}
      onMapReady={() => {
        ready.current = true
        fit()
      }}
      onRegionChangeComplete={(r) => geo?.({ lat: r.latitude, lng: r.longitude })}
      initialRegion={{ latitude: 20.59, longitude: 78.96, latitudeDelta: 27, longitudeDelta: 27 }}
    >
      {zones
        .filter((z) => z.enabled)
        .map((z) => (
          <Circle
            key={z.id}
            center={coords(z)}
            radius={z.radius}
            strokeColor="#6B55DB"
            fillColor="#7851ED26"
          />
        ))}
      {path.length > 1 && (
        <Polyline coordinates={path.map(coords)} strokeColor="#5D50EC" strokeWidth={5} />
      )}
      {fixes.map((p) => (
        <Circle
          key={'accuracy' + p.id}
          center={coords(p)}
          radius={p.accuracy || 5}
          strokeColor="#6355ff70"
          fillColor="#6355ff20"
        />
      ))}
      {fixes.map((p) => (
        <Marker
          key={p.id}
          coordinate={coords(p)}
          anchor={{ x: 0.5, y: 0.65 }}
          onPress={() => detail(p)}
        >
          <Pin act={() => detail(p)} p={p} self={p.id === self} />
        </Marker>
      ))}
    </MapView>
  )
}
