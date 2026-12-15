import React, { useState, useEffect, useCallback } from 'react'
import {
  View,
  ScrollView,
  Modal,
  KeyboardAvoidingView,
  StyleSheet,
  Pressable,
  Platform,
  ActivityIndicator,
  PanResponder,
  useWindowDimensions,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useLocalSearchParams } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import Constants from 'expo-constants'
import Animated, { FadeInDown, FadeIn } from 'react-native-reanimated'
import { MaterialCommunityIcons as M } from '@expo/vector-icons'
import { live, connect, session, register, restore } from '../src/platform'
import {
  useStore,
  set,
  read,
  navigate,
  open,
  close,
  detail,
  tabs,
  me,
  everyone,
  preferences,
  job,
  update,
  refresh,
  lost,
  toast,
  problem,
} from '../src/store'
import { Geo, hasFix, liveNow, Member, empty } from '../src/model'
import {
  Avatar,
  T,
  I,
  Tap,
  Round,
  Person,
  Brand,
  Toggle,
  Button,
  Line,
  Icon,
  center,
  row,
  shade,
  useC,
  useWide,
} from '../src/ui'
import DemoMap from '../src/MapBase'
import NativeMap from '../src/NativeMap'
import { Page, Sheet, Auth } from '../src/pages'

const navIcons: Icon[] = ['map', 'users', 'clock', 'bell', 'user']
function Nav() {
  const c = useC(),
    wide = useWide(),
    { tab, data } = useStore()
  return (
    <View
      style={[
        row,
        {
          justifyContent: 'space-around',
          gap: wide ? 4 : 0,
          backgroundColor: c.paper,
          paddingVertical: wide ? 0 : 4,
        },
      ]}
    >
      {tabs.map((name, i) => {
        const active = name === tab,
          ink = active ? c.main : c.muted
        return (
          <Tap
            key={name}
            label={name}
            onPress={() => navigate(name)}
            hover={c.wash}
            style={[
              center,
              wide ? row : { flex: 1 },
              {
                minHeight: wide ? 43 : 56,
                borderRadius: 14,
                paddingHorizontal: wide ? 14 : 0,
                gap: wide ? 9 : 3,
                backgroundColor: active && wide ? c.tint : undefined,
              },
            ]}
          >
            <View>
              <I name={navIcons[i]} color={ink} size={wide ? 18 : 21} />
              {((i === 3 && data.notifications.some((n) => !n.readAt)) ||
                (i === 1 && data.requests.length > 0)) && (
                <View
                  style={{
                    position: 'absolute',
                    right: -3,
                    top: -2,
                    width: 9,
                    height: 9,
                    borderRadius: 6,
                    borderWidth: 1.5,
                    borderColor: c.paper,
                    backgroundColor: '#FF637D',
                  }}
                />
              )}
            </View>
            <T w={active ? 3 : 2} color={ink} size={wide ? 14 : 10}>
              {name}
            </T>
          </Tap>
        )
      })}
    </View>
  )
}
function Header() {
  const c = useC(),
    wide = useWide(),
    p = me(useStore((s) => s.data))
  return (
    <View
      style={[
        row,
        {
          height: wide ? 78 : 62,
          paddingHorizontal: wide ? 28 : 16,
          backgroundColor: c.paper,
          justifyContent: 'space-between',
          borderBottomWidth: 1,
          borderColor: c.line,
        },
      ]}
    >
      <Brand />
      {wide && <Nav />}
      <View style={[row, { gap: wide ? 22 : 12 }]}>
        {!wide && !live && <Demo />}
        {live && Platform.OS === 'web' ? (
          <Round icon="log-out" label="Sign out" act={() => open('Sign out')} />
        ) : (
          <Tap
            label="SOS"
            onPress={() => open('SOS')}
            hover={c.pink}
            style={[
              row,
              center,
              {
                backgroundColor: c.pink,
                borderRadius: wide ? 14 : 20,
                height: wide ? 42 : 36,
                paddingHorizontal: wide ? 15 : 11,
                gap: 6,
              },
            ]}
          >
            <M name="alarm-light-outline" size={19} color={c.danger} />
            <T color={c.danger} w={3} size={14}>
              SOS
            </T>
          </Tap>
        )}
        {wide && (
          <Tap label="My profile" onPress={() => navigate('Profile')}>
            <Avatar p={p} status size={42} />
          </Tap>
        )}
      </View>
    </View>
  )
}
function Demo() {
  const c = useC()
  return (
    <Tap label="About demo mode" onPress={() => open('Demo mode')} style={[row, { gap: 6 }]}>
      <View style={{ width: 7, height: 7, backgroundColor: '#F3A13A', borderRadius: 5 }} />
      <T size={12} w={2} color={c.muted}>
        Demo
      </T>
    </Tap>
  )
}
function Sharing() {
  const c = useC(),
    { data, offline } = useStore(),
    dev = me(data)
  const active = !!dev.active
  if (live && Platform.OS === 'web')
    return (
      <Button
        title={offline ? 'Reconnect' : 'Refresh devices'}
        icon="refresh-cw"
        kind="soft"
        act={() => void refresh()}
      />
    )
  return (
    <View style={[row, { padding: 15, gap: 12, backgroundColor: c.tint, borderRadius: 17 }]}>
      <Tap
        label="Manage location sharing"
        onPress={() => open('Sharing')}
        style={[row, { gap: 11, flex: 1 }]}
      >
        <M
          name={active ? 'map-marker-radius-outline' : 'map-marker-off-outline'}
          size={26}
          color={c.main}
        />
        <View style={{ flex: 1, gap: 1 }}>
          <T w={3} size={14}>
            Location sharing
          </T>
          <T size={12} color={c.muted}>
            {offline
              ? 'Offline · updates paused'
              : dev.paused
                ? 'Paused · tap to resume'
                : active
                  ? data.viewers.length
                    ? 'Sharing with ' +
                      data.viewers.length +
                      (data.viewers.length === 1 ? ' person' : ' people')
                    : 'Only this account'
                  : 'Off on this device'}
          </T>
        </View>
      </Tap>
      <Toggle
        label="Location sharing"
        value={active}
        act={() =>
          active
            ? void job(async () => {
                await update('sharing', { active: false, alerts: false, days: dev.historyDays || 0 })
                toast('Sharing stopped. Access revoked.')
              })
            : open('Location access')
        }
      />
    </View>
  )
}
function CircleList({
  members,
  expanded,
  toggle,
}: {
  members: Member[]
  expanded: boolean
  toggle: () => void
}) {
  const useCompactWidth = useWindowDimensions().width < 590
  const { data, circle } = useStore(),
    c = useC(),
    wide = useWide(),
    online = members.filter(liveNow).length
  const devices = circle === '@devices'
  const name = devices
    ? 'My devices'
    : data.circles.find((x) => x.id === circle)?.name || 'All connections'
  const pan = PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 10,
    onPanResponderRelease: (_, g) => {
      if (expanded ? g.dy > 15 : g.dy < -15) toggle()
    },
  })
  return (
    <>
      {!wide && (
        <Tap
          label={expanded ? 'Collapse member list' : 'Expand member list'}
          onPress={toggle}
          style={[center, { height: 23 }]}
        >
          <View {...pan.panHandlers} style={[center, { height: 23, width: 130 }]}>
            <View
              style={{
                width: 40,
                height: 4,
                borderRadius: 3,
                backgroundColor: c.line === undefined ? c.muted : '#D3D6E2',
              }}
            />
          </View>
        </Tap>
      )}
      <View
        style={[
          row,
          { gap: 10, paddingHorizontal: 19, paddingTop: wide ? 22 : 2, paddingBottom: wide ? 20 : 11 },
        ]}
      >
        <Tap label="Select circle" onPress={() => open('Circles')} style={{ flex: 1, gap: 5 }}>
          <View style={[row, { gap: 8 }]}>
            <T one w={3} size={wide ? 23 : 20} style={{ flexShrink: 1 }}>
              {name}
            </T>
            <I name="chevron-down" color={c.ink} size={19} />
          </View>
          <View style={[row, { gap: 8 }]}>
            <T color={c.muted} size={13}>
              {members.length} {devices ? 'device' : 'member'}
              {members.length === 1 ? '' : 's'}
            </T>
            <View style={{ backgroundColor: c.green, width: 6, height: 6, borderRadius: 4 }} />
            <T color={c.green} size={13} w={2}>
              {online} online
            </T>
          </View>
        </Tap>
        {!wide && (
          <Round
            icon={expanded ? 'chevron-down' : 'chevron-up'}
            label={expanded ? 'Collapse' : 'Expand'}
            act={toggle}
          />
        )}
        {devices ? (
          <Round label="Set up phone" icon="plus" act={() => open('Set up phone')} fill />
        ) : (
          <Round
            label="Find my devices"
            icon="smartphone"
            act={() => set({ circle: '@devices', focus: undefined })}
            fill
          />
        )}
      </View>
      {wide || expanded ? (
        <>
          <Line />
          <ScrollView
            style={{ flexShrink: 1 }}
            contentContainerStyle={{ paddingVertical: 5, paddingHorizontal: 8 }}
          >
            {members.map((p, i) => (
              <React.Fragment key={p.id}>
                {i > 0 && (
                  <View style={{ marginLeft: 74, marginRight: 13 }}>
                    <Line />
                  </View>
                )}
                <Person p={p} self={p.id === data.device} />
              </React.Fragment>
            ))}
            {members.length === 1 && !devices && (
              <View style={{ padding: 10 }}>
                <Button
                  title="Invite someone"
                  icon="user-plus"
                  kind="soft"
                  act={() => open('Add connection')}
                />
              </View>
            )}
          </ScrollView>
        </>
      ) : (
        <View style={[row, { paddingHorizontal: 12, gap: 4, paddingBottom: 12 }]}>
          {members.slice(0, 5).map((p) => (
            <Tap
              style={[center, { flex: 1, gap: 4, flexDirection: useCompactWidth ? 'column' : 'row' }]}
              key={p.id}
              label={'View ' + p.name}
              onPress={() => detail(p)}
            >
              <Avatar p={p} status size={40} />
              <T
                one
                w={2}
                color={c.ink}
                size={useCompactWidth ? 11 : 14}
                style={{ marginLeft: useCompactWidth ? 0 : 6, maxWidth: 80 }}
              >
                {devices ? p.name : p.id === data.device ? 'You' : p.name.split(' ')[0]}
              </T>
            </Tap>
          ))}
        </View>
      )}
      {devices && !members.length && (
        <View style={{ padding: 18 }}>
          <T>Sign into LiveTrack on your Android phone and enable location. Tap + for setup.</T>
        </View>
      )}
      <View style={{ paddingHorizontal: 16, paddingBottom: wide ? 17 : 10, paddingTop: wide ? 6 : 0 }}>
        <Sharing />
      </View>
    </>
  )
}
function Dashboard() {
  const c = useC(),
    wide = useWide(),
    s = useStore(),
    { data, tab, pick, showRoute } = s
  const [expanded, expand] = useState(false),
    [layer, changeLayer] = useState(false),
    [zoom, changeZoom] = useState(0)
  const [size, measure] = useState({ width: 0, height: 0 })
  const circle = data.circles.find((x) => x.id === s.circle)
  const members =
    s.circle === '@devices'
      ? data.devices
          .filter((d) => d.model !== 'LiveTrack Web')
          .map((d) => ({
            ...d,
            place: hasFix(d)
              ? undefined
              : d.paused
                ? 'Paused'
                : d.active
                  ? 'Waiting for GPS'
                  : 'Location off',
          }))
      : everyone(data).filter(
          (p) =>
            !circle ||
            p.id === data.device ||
            p.ownerId === circle.ownerId ||
            data.members.some((m) => m.memberId === p.ownerId && m.circleId === circle.id),
        )
  const self = me(data)
  const otherDevice = data.devices.find((d) => d.id === s.focus?.id && d.id !== data.device)
  const allowedRoute =
    s.routeOwner === data.device || members.some((m) => m.id === s.routeOwner && m.allowHistory)
  const googleMap = Platform.OS === 'android' && (live || !!Constants.expoConfig?.extra?.mapsConfigured)
  const Base = googleMap || Platform.OS === 'web' ? NativeMap : DemoMap
  const selectGeo = useCallback((pin: Geo) => set({ pin }), [])
  const map = tab === 'Map' || pick || showRoute
  const panelWidth = wide ? Math.min(380, Math.max(328, size.width * 0.27)) : size.width
  const inset = wide && !pick && !showRoute ? panelWidth + 39 : 0
  const [collapsedHeight, setCollapsedHeight] = useState(0)
  const listHeight = wide || pick || showRoute ? 0 : collapsedHeight || (size.width < 590 ? 229 : 210)
  const mapHeight = Math.max(1, size.height - listHeight)
  const compactControls = !wide && mapHeight < 430 && size.width < 590
  const btn = (icon: Icon, label: string, act: () => void, active = false) => (
    <Tap
      label={label}
      onPress={act}
      hover={c.wash}
      style={[
        center,
        { width: 46, height: 46, borderRadius: 16, backgroundColor: active ? c.tint : c.paper },
      ]}
    >
      <I name={icon} size={21} color={active ? c.main : c.ink} />
    </Tap>
  )
  const control = [shade, { backgroundColor: c.paper, borderRadius: 16, overflow: 'hidden' as const }]
  return (
    <View
      onLayout={(e) => measure(e.nativeEvent.layout)}
      style={{ flex: 1, overflow: 'hidden', backgroundColor: c.wash }}
    >
      {size.width > 0 && (wide || map) && (
        <View
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: mapHeight,
            overflow: 'hidden',
          }}
        >
          <View
            style={{
              position: 'absolute',
              left: inset / 2,
              top: 0,
              bottom: 0,
              width: size.width - inset,
            }}
          >
            <View style={{ position: 'absolute', left: -inset / 2, width: size.width, height: '100%' }}>
              <Base
                width={size.width + inset}
                inset={inset}
                height={mapHeight}
                people={showRoute ? [] : otherDevice ? [otherDevice] : members}
                self={data.device}
                path={allowedRoute && (tab === 'History' || showRoute) ? s.route || [] : []}
                zones={data.zones}
                focus={
                  s.focus?.id === 'trip'
                    ? s.focus
                    : [...members, ...data.devices].find((d) => d.id === s.focus?.id)
                }
                layer={layer}
                zoom={zoom}
                geo={pick ? selectGeo : undefined}
              />
            </View>
          </View>
          {wide && !live && (
            <View
              style={[
                shade,
                center,
                {
                  position: 'absolute',
                  top: 24,
                  right: 86,
                  height: 46,
                  backgroundColor: c.paper,
                  borderRadius: 16,
                  paddingHorizontal: 16,
                },
              ]}
            >
              <Demo />
            </View>
          )}
          <View style={[control, { position: 'absolute', top: wide ? 24 : 14, right: wide ? 24 : 14 }]}>
            {btn(
              'layers',
              googleMap ? 'Satellite view' : 'Show saved places',
              () => {
                changeLayer(!layer)
                toast(
                  googleMap
                    ? layer
                      ? 'Street map'
                      : 'Satellite map'
                    : layer
                      ? 'Places hidden'
                      : 'Saved places visible',
                )
              },
              layer,
            )}
          </View>
          {mapHeight > 260 && (
            <View
              style={[
                control,
                compactControls
                  ? { position: 'absolute', left: 14, top: 14, flexDirection: 'row' }
                  : { position: 'absolute', right: wide ? 24 : 14, bottom: wide ? 93 : 91 },
              ]}
            >
              {btn('plus', 'Zoom in', () => changeZoom((n) => Math.min(9, n + 1)))}
              {compactControls ? <View style={{ width: 1, backgroundColor: c.line }} /> : <Line />}
              {btn('minus', 'Zoom out', () => changeZoom((n) => Math.max(-4, n - 1)))}
            </View>
          )}
          <View style={{ position: 'absolute', right: wide ? 24 : 14, bottom: wide ? 34 : 26 }}>
            <View style={control}>
              {btn(
                'crosshair',
                'Recenter map',
                () => {
                  changeZoom(0)
                  set({ focus: s.focus ? undefined : hasFix(self) ? { ...self } : undefined })
                },
                true,
              )}
            </View>
          </View>
          {pick && (
            <View pointerEvents="none" style={[StyleSheet.absoluteFill, center]}>
              <M name="map-marker" size={44} color={c.main} style={{ marginBottom: 42 }} />
            </View>
          )}
          {(pick || showRoute) && (
            <View
              style={{ position: 'absolute', bottom: 26, left: 20, right: 80, alignItems: 'center' }}
            >
              <Button
                act={() =>
                  pick ? set({ pick: false, sheet: 'New place' }) : set({ showRoute: false })
                }
                title={pick ? 'Use this location' : 'Back to history'}
                icon={pick ? 'map-pin' : 'arrow-left'}
              />
            </View>
          )}
        </View>
      )}
      {!pick && !showRoute && (
        <Animated.View
          entering={FadeInDown.duration(250)}
          key={tab}
          onLayout={(event) => {
            if (!wide && tab === 'Map' && !expanded) setCollapsedHeight(event.nativeEvent.layout.height)
          }}
          style={[
            shade,
            wide
              ? {
                  position: 'absolute',
                  left: 24,
                  top: 24,
                  width: panelWidth,
                  maxHeight: Math.max(size.height - 48, 300),
                  borderRadius: 25,
                }
              : map
                ? {
                    position: 'absolute',
                    left: 0,
                    right: 0,
                    bottom: 0,
                    maxHeight: '94%',
                    borderTopLeftRadius: 24,
                    borderTopRightRadius: 24,
                  }
                : { flex: 1 },
            { backgroundColor: c.paper, overflow: 'hidden' },
          ]}
        >
          {tab === 'Map' ? (
            <CircleList members={members} expanded={expanded} toggle={() => expand(!expanded)} />
          ) : (
            <Page />
          )}
        </Animated.View>
      )}
    </View>
  )
}
function Toast() {
  const msg = useStore((s) => s.message)
  return msg ? (
    <View
      pointerEvents="none"
      style={{ position: 'absolute', left: 12, right: 12, bottom: 28, alignItems: 'center' }}
    >
      <View
        style={[
          shade,
          {
            backgroundColor: '#222B46',
            paddingHorizontal: 20,
            paddingVertical: 13,
            borderRadius: 17,
            maxWidth: 435,
          },
        ]}
      >
        <T size={13} color="white" w={2}>
          {msg}
        </T>
      </View>
    </View>
  ) : null
}
function Dialog() {
  const c = useC(),
    wide = useWide(),
    s = useStore(),
    insets = useSafeAreaInsets()
  if (!s.sheet) return null
  return (
    <Modal transparent visible animationType="fade" onRequestClose={close} statusBarTranslucent>
      <KeyboardAvoidingView
        style={{
          flex: 1,
          justifyContent: wide ? 'center' : 'flex-end',
          alignItems: 'center',
          backgroundColor: '#0F173D65',
          paddingTop: insets.top + 18,
        }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <Pressable accessibilityLabel="Dismiss" onPress={close} style={StyleSheet.absoluteFill} />
        <Animated.View
          entering={FadeInDown.duration(210)}
          key={s.sheet}
          style={[
            shade,
            {
              backgroundColor: c.paper,
              width: '100%',
              maxWidth: wide ? 446 : 640,
              maxHeight: '95%',
              paddingBottom: wide ? 12 : insets.bottom + 10,
              borderTopLeftRadius: 27,
              borderTopRightRadius: 27,
              borderRadius: wide ? 27 : 0,
            },
          ]}
        >
          <View style={[row, { padding: 20, paddingBottom: 12, gap: 10 }]}>
            <T w={3} size={22} style={{ flex: 1 }}>
              {s.sheet}
            </T>
            <Round label="Close" icon="x" act={close} />
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingHorizontal: 21, paddingBottom: 16, paddingTop: 4, gap: 11 }}
          >
            <Sheet />
          </ScrollView>
        </Animated.View>
        <Toast />
      </KeyboardAvoidingView>
    </Modal>
  )
}
export default function Home() {
  const c = useC(),
    wide = useWide(),
    insets = useSafeAreaInsets(),
    s = useStore()
  const [loading, load] = useState(live)
  const { token } = useLocalSearchParams<{ token: string }>()
  useEffect(() => {
    void preferences()
    if (!live) return
    return session(async (ready) => {
      if (ready)
        try {
          await register()
          await restore()
          await refresh()
        } catch (e) {
          toast(problem(e))
        }
      else
        set({
          data: empty,
          selected: '',
          sheet: '',
          route: [],
          focus: undefined,
          tab: 'Map',
          circle: '@devices',
        })
      load(false)
    })
  }, [])
  useEffect(() => {
    if (!live || !s.data.uid) return
    const disconnect = connect(refresh, lost)
    const timer = setInterval(refresh, 30000)
    return () => {
      clearInterval(timer)
      disconnect()
    }
  }, [s.data.uid])
  useEffect(() => {
    if (token && s.data.uid && s.token !== token) set({ token, sheet: 'Open invitation' })
  }, [token, s.data.uid])
  useEffect(() => {
    const timer = setInterval(() => {
      const d = read().data
      const sample = (p: Member) =>
        !live && hasFix(p) && p.id !== 'olivia' && p.id !== 'tablet'
          ? { ...p, recordedAt: new Date(Date.now() - (p.id === 'james' ? 62000 : 9000)).toISOString() }
          : p
      set({
        data: {
          ...d,
          devices: d.devices.map(sample),
          people: d.people.map(sample),
          viewers: d.viewers.filter((v) => !v.expiresAt || Date.parse(v.expiresAt) > Date.now()),
        },
      })
    }, 15000)
    return () => clearInterval(timer)
  }, [])
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: c.paper,
        paddingTop: insets.top,
        paddingBottom: insets.bottom,
        paddingLeft: insets.left,
        paddingRight: insets.right,
      }}
    >
      <StatusBar style={s.dark ? 'light' : 'dark'} />
      {loading ? (
        <View style={[center, { flex: 1, gap: 24 }]}>
          <Brand />
          <ActivityIndicator color={c.main} />
        </View>
      ) : s.data.uid ? (
        <>
          <Header />
          <Dashboard />
          {!wide && <Nav />}
          <Dialog />
        </>
      ) : (
        <Auth />
      )}
      {!s.sheet && <Toast />}
    </View>
  )
}
