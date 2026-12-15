import React, { useState, useEffect } from 'react'
import { View, ScrollView, Platform } from 'react-native'
import { live, api, saveFile, login, register, restore } from './platform'
import { useStore, set, read, me, open, detail, job, update, toast, refresh, prefer } from './store'
import { Fix, meters, when, expires, directions } from './model'
import {
  T,
  Tap,
  Entry,
  Note,
  Line,
  Person,
  Round,
  Avatar,
  Button,
  Label,
  Input,
  Toggle,
  Brand,
  useC,
  row,
  center,
  useWide,
} from './ui'
export { Sheet } from './Sheet'

export function Auth() {
  const c = useC(),
    [step, go] = useState('welcome'),
    [value, change] = useState(''),
    [pw, pass] = useState(''),
    [name, setName] = useState(''),
    [code, otp] = useState('')
  const titles: Record<string, string> = {
    welcome: 'Find your devices.',
    login: 'Welcome back',
    register: 'Create your account',
    phone: 'Use your phone number',
    code: 'Enter the SMS code',
    reset: 'Reset your password',
    sent: 'Check your inbox',
    verify: 'Verify your email',
  }
  function submit(method: string) {
    void job(async () => {
      const next = await login(method, method === 'code' ? code : value.trim(), pw, name.trim())
      if (next !== 'ready') {
        go(next)
        if (next === 'verify' && method === 'verify') toast('Follow the link in your email first.')
      }
    })
  }
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[center, { flexGrow: 1, padding: 24, backgroundColor: c.wash }]}
    >
      <View
        style={{
          width: '100%',
          maxWidth: 430,
          backgroundColor: c.paper,
          padding: 26,
          gap: 16,
          borderRadius: 28,
        }}
      >
        <Brand />
        <T w={3} size={27} style={{ marginTop: 10 }}>
          {titles[step]}
        </T>
        {!live ? (
          <>
            <Note>Sign-in is unavailable on this installation. Your location stays private until you connect a phone and enable sharing.</Note>
            <Entry icon="server" title="Service setup required"
              hint={Platform.OS === 'web' ? 'Configure Firebase and open LiveTrack at its secure API address.' : 'Connect Firebase, Google Maps and the LiveTrack service, then rebuild the app.'} />
            {Platform.OS === 'web' && <Button title="Reload" act={() => window.location.reload()} />}
          </>
        ) : step === 'welcome' ? (
          <>
            <Note>
              Sign in with the same account you use in LiveTrack on your phone. Each phone needs
              location enabled in the app.
            </Note>
            <Entry
              icon="shield"
              title="Private by default"
              hint="Location stays off until you opt in."
            />
            <Entry
              icon="clock"
              title="Share on your terms"
              hint="Set a time limit or stop at any moment."
            />
            <Button title="Continue with Google" act={() => submit('google')} />
            <Button kind="soft" title="Use email" act={() => go('login')} />
          </>
        ) : step === 'sent' ? (
          <Note>If your email is registered, follow the link to reset your password.</Note>
        ) : (
          <>
            {step === 'register' && (
              <Input placeholder="Display name" value={name} onChangeText={setName} />
            )}
            {step === 'code' ? (
              <Input
                placeholder="6-digit code"
                keyboardType="number-pad"
                maxLength={6}
                value={code}
                onChangeText={otp}
              />
            ) : step === 'verify' ? (
              <Note>Open the verification link in your email, then come back here.</Note>
            ) : (
              <Input
                placeholder={step === 'phone' ? 'Phone with country code' : 'Email address'}
                keyboardType={step === 'phone' ? 'phone-pad' : 'email-address'}
                value={value}
                onChangeText={change}
              />
            )}
            {['login', 'register'].includes(step) && (
              <Input placeholder="Password" secureTextEntry value={pw} onChangeText={pass} />
            )}
            {step === 'phone' && (
              <Note>Firebase will send an SMS verification code. Message rates may apply.</Note>
            )}
            <Button
              title={
                step === 'login'
                  ? 'Sign in'
                  : step === 'phone'
                    ? 'Send code'
                    : step === 'reset'
                      ? 'Send reset link'
                      : 'Continue'
              }
              disabled={step === 'register' && !name.trim()}
              act={() => submit(step)}
            />
            {step === 'login' && (
              <>
                <Button title="Continue with Google" kind="soft" act={() => submit('google')} />
                {Platform.OS !== 'web' && (
                  <>
                    <Button
                      title="Sign in by phone"
                      kind="soft"
                      act={() => {
                        change('')
                        go('phone')
                      }}
                    />
                    <Button title="Create an account" kind="text" act={() => go('register')} />
                  </>
                )}
                <Button title="Forgot password?" kind="text" act={() => go('reset')} />
              </>
            )}
          </>
        )}
        {step !== 'welcome' && step !== 'login' && (
          <Button
            title="Back to sign in"
            kind="text"
            act={() => {
              change('')
              go('login')
            }}
          />
        )}
      </View>
    </ScrollView>
  )
}
function History() {
  const c = useC(),
    s = useStore(),
    { data, route = [] } = s,
    [offset, shift] = useState(0),
    [device, select] = useState(s.selected || data.device)
  const self = me(data),
    date = new Date()
  date.setHours(0, 0, 0, 0)
  date.setDate(date.getDate() - offset)
  const target = [self, ...data.people].find((p) => p.id === device)
  const own = device === self.id,
    ok = own ? !!self.historyDays : !!target?.allowHistory && !expires(target!)
  const wide = useWide()
  useEffect(() => {
    let keep = true
    set({ route: [], routeOwner: device })
    if (ok) {
        api<Fix[]>('history?device=' + device + '&start=' + encodeURIComponent(date.toISOString()))
          .then((r) => {
            if (keep) set({ route: r })
          })
          .catch(() => toast('Could not load history.'))
    }
    return () => {
      keep = false
    }
  }, [device, offset, ok, self.historyDays])
  const distance = route.slice(1).reduce((sum, p, i) => sum + meters(p, route[i]), 0)
  const clock = (p: Fix) =>
    new Date(p.recordedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  return (
    <>
      {data.people.some((p) => p.allowHistory) && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8, paddingVertical: 5 }}
        >
          {[self, ...data.people.filter((p) => p.allowHistory)].map((p) => (
            <Tap
              key={p.id}
              label={p.name}
              onPress={() => select(p.id)}
              style={[
                row,
                {
                  gap: 6,
                  padding: 7,
                  backgroundColor: p.id === device ? c.tint : c.wash,
                  borderRadius: 24,
                },
              ]}
            >
              <Avatar p={p} size={27} />
              <T size={13} w={2}>
                {p.id === self.id ? 'You' : p.name.split(' ')[0]}
              </T>
            </Tap>
          ))}
        </ScrollView>
      )}
      <View style={[row, { justifyContent: 'space-between', marginVertical: 12 }]}>
        <Round icon="chevron-left" label="Previous day" act={() => shift((n) => Math.min(n + 1, 30))} />
        <T w={3} size={15}>
          {offset === 0 ? 'Today · ' : ''}
          {date.toLocaleDateString([], { month: 'short', day: 'numeric' })}
        </T>
        <Round icon="chevron-right" label="Next day" act={() => shift((n) => Math.max(n - 1, 0))} />
      </View>
      {ok && route.length > 0 ? (
        <>
          <View
            style={{ padding: 18, backgroundColor: c.tint, borderRadius: 18, gap: 5, marginBottom: 12 }}
          >
            <T size={26} w={3} color={c.main}>
              {(distance / 1000).toFixed(2)} km
            </T>
            <T color={c.muted} size={13}>
              {clock(route[0])} – {clock(route[route.length - 1])}
            </T>
          </View>
          {!wide && (
            <Button
              title="View route"
              icon="map"
              act={() => set({ showRoute: true, focus: undefined })}
            />
          )}
          <Label>Timeline</Label>
          {route.map((p, i) =>
            p.place || !i || i === route.length - 1 || i % Math.ceil(route.length / 8) === 0 ? (
              <Entry
                key={i}
                icon={i ? 'map-pin' : 'navigation'}
                title={p.place || p.lat.toFixed(5) + ', ' + p.lng.toFixed(5)}
                hint={clock(p)}
                act={() => {
                  set({ focus: { ...p, id: 'trip', name: 'Route' }, showRoute: !wide })
                }}
              />
            ) : null,
          )}
          {own && (
            <>
              <Line />
              <Entry
                icon="download"
                title="Export this day as CSV"
                act={() =>
                  job(async () => {
                    await saveFile(
                      'time,latitude,longitude\n' +
                        route.map((p) => [p.recordedAt, p.lat, p.lng].join(',')).join('\n'),
                    )
                  })
                }
              />
            </>
          )}
        </>
      ) : (
        <Note>
          {ok
            ? 'There are no saved locations on this day.'
            : own
              ? 'History is off. Choose a retention period in Privacy to start saving trips while sharing.'
              : 'History is private.'}
        </Note>
      )}
      {own && (
        <>
          <Entry
            icon="shield"
            title="History settings"
            hint={self.historyDays ? 'Keep for ' + self.historyDays + ' days' : 'Off'}
            act={() => open('Privacy')}
          />
          <Entry icon="trash-2" title="Delete my history" red act={() => open('Delete history')} />
        </>
      )}
    </>
  )
}
export function Page() {
  const c = useC(),
    s = useStore(),
    { data, tab } = s,
    self = me(data)
  const people = data.people.filter((p) => !expires(p))
  return (
    <>
      <View style={[row, { justifyContent: 'space-between', padding: 20 }]}>
        <T w={3} size={23}>
          {tab}
        </T>
        {tab === 'Connections' ? (
          <Round label="Add connection" icon="plus" fill act={() => open('Add connection')} />
        ) : tab === 'Alerts' ? (
          <Round label="Manage places" icon="map-pin" tint act={() => open('Places')} />
        ) : (
          <Round label="Privacy" icon="shield" tint act={() => open('Privacy')} />
        )}
      </View>
      <Line />
      <ScrollView
        style={{ flexShrink: 1 }}
        contentContainerStyle={{ padding: 16, paddingTop: 8, paddingBottom: 22, gap: 4 }}
      >
        {tab === 'Connections' && (
          <>
            {data.requests.length > 0 && <Label>Requests</Label>}
            {data.requests.map((r) => (
              <Entry
                key={r.id}
                icon="user-plus"
                title={r.name}
                hint="Wants to see your location"
                act={() => set({ selected: r.id, sheet: 'Sharing request' })}
              />
            ))}
            <Label>Sharing with you</Label>
            {people.map((p) => (
              <Person p={p} key={p.id} />
            ))}
            {!people.length && (
              <Note>Invite someone to see their location here after they approve.</Note>
            )}
            <Line />
            <Entry icon="users" title="Manage circles" act={() => open('Circles')} />
            <Entry
              icon="map-pin"
              title="Who can see me"
              hint={data.viewers.length + ' active permissions'}
              act={() => open('Sharing')}
            />
            <Button title="Add connection" icon="plus" act={() => open('Add connection')} />
          </>
        )}
        {tab === 'History' && <History />}
        {tab === 'Alerts' && (
          <>
            {data.emergencies
              .filter((e) => !expires(e))
              .map((e) => (
                <Entry
                  key={e.id}
                  icon="alert-circle"
                  title={'SOS · ' + e.name}
                  red
                  hint={new Date(e.createdAt).toLocaleString() + ' · Directions'}
                  act={() => directions(e)}
                />
              ))}
            <Entry
              icon="map-pin"
              title="Place alerts"
              hint={data.zones.length + ' saved places'}
              act={() => open('Places')}
            />
            <Line />
            {data.requests.map((r) => (
              <Entry
                key={r.id}
                icon="user-plus"
                title={'Request from ' + r.name}
                hint="Review sharing permissions"
                act={() => set({ selected: r.id, sheet: 'Sharing request' })}
              />
            ))}
            {data.notifications.map((n) => (
              <Entry
                key={n.id}
                icon={n.body.includes('arrived') ? 'map-pin' : 'bell'}
                title={n.body}
                hint={when(n.createdAt)}
                right={
                  !n.readAt ? (
                    <View style={{ width: 9, height: 9, borderRadius: 6, backgroundColor: c.main }} />
                  ) : null
                }
              />
            ))}
            {!data.notifications.length && <Note>You're up to date.</Note>}
            {data.notifications.some((n) => !n.readAt) && (
              <Button title="Mark all as read" kind="text" act={() => job(() => update('read'))} />
            )}
          </>
        )}
        {tab === 'Profile' && (
          <>
            <View style={[center, { gap: 8, padding: 15 }]}>
              <Avatar p={self} size={76} />
              <T size={20} w={3}>
                {data.name}
              </T>
              <T color={c.muted} size={13}>
                {self.model}
              </T>
            </View>
            <Line />
            <Entry icon="smartphone" title="My devices" act={() => open('My devices')} />
            <Entry
              icon="star"
              title="LiveTrack Plus"
              hint="Monthly travel reports"
              act={() => open('LiveTrack Plus')}
            />
            <Entry icon="shield" title="Privacy & security" act={() => open('Privacy')} />
            <Entry icon="heart" title="Trusted contacts" act={() => open('Trusted contacts')} />
            <Entry icon="settings" title="Tracking settings" act={() => open('Settings')} />
            <Entry
              icon="moon"
              title="Dark mode"
              right={<Toggle label="Dark mode" value={s.dark} act={(dark) => prefer({ dark })} />}
            />
              <Entry icon="log-out" title="Sign out" red act={() => open('Sign out')} />
          </>
        )}
      </ScrollView>
    </>
  )
}
