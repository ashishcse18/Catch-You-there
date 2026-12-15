import React, { useState } from 'react'
import { View, Share, Platform } from 'react-native'
import * as Clipboard from 'expo-clipboard'
import { CameraView, useCameraPermissions } from 'expo-camera'
import QRCode from 'react-native-qrcode-svg'
import { api, live, getFix, logout, register, stop, start } from './platform'
import {
  useStore,
  set,
  me,
  open,
  close,
  detail,
  navigate,
  job,
  update,
  toast,
  prefer,
  selectedPerson,
} from './store'
import { hasFix, liveNow, when, expires, Member } from './model'
import {
  T,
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
  Options,
  Power,
  useC,
  row,
  center,
} from './ui'
import { directions } from './model'
import { Subscription } from './Subscription'

function Scanner() {
  const [permission, request] = useCameraPermissions()
  if (!live)
    return (
      <Note>
        Camera pairing is available in a configured Android build. This demo uses fictional connections.
      </Note>
    )
  if (!permission?.granted)
    return (
      <>
        <Note>
          Use the camera to read a LiveTrack code. You’ll review who is asking before you share
          anything.
        </Note>
        <Button title="Allow camera" act={() => void request()} />
      </>
    )
  return (
    <CameraView
      style={{ height: 330 }}
      barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
      onBarcodeScanned={({ data }) => {
        const token = data.match(/^livetrack:\/\/\/pair\?token=([a-zA-Z0-9_-]{43})$/)?.[1]
        if (token) set({ sheet: 'Open invitation', token })
        else toast('Scan a LiveTrack QR code.')
      }}
    />
  )
}
export function Sheet() {
  const s = useStore(),
    { sheet: title, data } = s,
    c = useC(),
    self = me(data),
    p = selectedPerson(s)
  const [value, change] = useState(''),
    [option, choose] = useState(0),
    [history, historyOn] = useState(false),
    [alerts, alertsOn] = useState(false)
  const r = data.requests.find((q) => q.id === s.selected)
  const circle = data.circles.find((q) => q.id === s.circle)
  const mine = circle?.ownerId === data.uid
  const here = hasFix(self) ? self : undefined
  const sharing = { active: !!self.active, days: self.historyDays || 0, alerts: !!self.alerts }
  const exit = (op: string, body: any = {}, message = '') =>
    job(async () => {
      await update(op, body)
      close()
      if (message) toast(message)
    })
  const more = (name: string) => () => open(name)
  const jump = (target: Member) => {
    navigate('Map')
    set({
      focus: { ...target },
      circle: data.devices.some((d) => d.id === target.id) ? '@devices' : '',
    })
  }
  const link = () =>
    job(async () => {
      const result = live
        ? await api<{ token: string }>('link', { circle: mine ? s.circle : null })
        : { token: 'demo' }
      set({ sheet: 'Invitation link', link: 'livetrack:///pair?token=' + result.token })
    })
  const days = [0, 1, 7, 30]
  const people = [
    ...data.people.map((p) => ({ ...p, id: p.ownerId! })),
    ...data.viewers,
    ...data.contacts,
  ].filter((p, i, a) => a.findIndex((q) => q.id === p.id) === i)
  const minutes = [60, 480, 1440, 10080]
  switch (title) {
    case 'LiveTrack Plus':
      return <Subscription />
    case 'Set up phone':
      return (
        <>
          <Entry
            icon="smartphone"
            title="Install LiveTrack on the phone"
            hint="Open the Android app and sign in with this same Google or verified email account."
          />
          <Entry
            icon="map-pin"
            title="Enable location on that phone"
            hint="Turn on location sharing and allow Android location access. No other viewer is added."
          />
          <Entry
            icon="navigation"
            title="Optional background updates"
            hint="Use Profile → Tracking settings on that phone. Android will display a notification."
          />
          <Button title="Done" act={close} />
        </>
      )
    case 'Demo mode':
      return (
        <>
          <Note>
            Explore LiveTrack with fictional people and sample locations in San Francisco. This preview
            never reads GPS, contacts anyone or sends an SOS.
          </Note>
          <Entry
            icon="info"
            title="Map data"
            hint="Online map with OpenStreetMap data. Offline preview by OpenFreeMap and OpenMapTiles. Portraits from Random User."
          />
          <Button title="Back to LiveTrack" act={close} />
        </>
      )
    case 'Details':
      if (!p || expires(p)) return <Note>This location is no longer available.</Note>
      const own = p.id === data.device
      return (
        <>
          <View style={[center, { gap: 8, paddingBottom: 6 }]}>
            <Avatar p={p} size={72} status />
            <T w={3} size={22}>
              {p.name}
            </T>
            <View style={[row, { gap: 12 }]}>
              <T w={2} size={13} color={liveNow(p) ? c.green : c.muted}>
                {liveNow(p) ? 'Live' : hasFix(p) ? 'Last known' : 'No location'} · {when(p.recordedAt)}
              </T>
              <Power value={p.battery} />
            </View>
          </View>
          <Line />
          {hasFix(p) ? (
            <>
              <Entry
                icon="map-pin"
                title={p.place || 'Location'}
                hint={
                  p.lat.toFixed(5) +
                  ', ' +
                  p.lng.toFixed(5) +
                  (p.accuracy != null ? ' · ±' + Math.round(p.accuracy) + ' m' : '')
                }
              />
              {!!p.speed && p.speed > 0 && (
                <Entry icon="navigation" title={Math.round(p.speed * 3.6) + ' km/h'} />
              )}
              <Button title="Show on map" icon="map" act={() => jump(p)} />
              <Button title="Directions" icon="navigation" kind="soft" act={() => directions(p)} />
            </>
          ) : (
            <Note>
              {own ? 'Enable location sharing to see this device.' : 'No GPS update is available yet.'}
            </Note>
          )}
          {own || p.allowHistory ? (
            <Entry
              icon="clock"
              title="Location history"
              act={() => set({ tab: 'History', sheet: '', selected: p.id, showRoute: false })}
            />
          ) : null}
          {own ? (
            <Entry icon="shield" title="Manage sharing" act={more('Sharing')} />
          ) : data.devices.some((d) => d.id === p.id) ? (
            <>
              <Button
                title="Notify device"
                kind="soft"
                act={() =>
                  exit(
                    'ring/' + p.id,
                    {},
                    live ? 'Notification requested' : 'Demo only · no notification sent',
                  )
                }
              />
              <Button title="Remove device" kind="text" act={more('Remove device')} />
            </>
          ) : (
            <Entry icon="heart" title="Trusted contacts" act={more('Trusted contacts')} />
          )}
        </>
      )
    case 'Add connection':
      return (
        <>
          <Note>
            Ask someone to share their location{mine ? ' in ' + circle?.name : ''}. They decide whether
            to share and for how long.
          </Note>
          <Entry
            icon="phone"
            title="Mobile number"
            hint="Invite using a verified number"
            act={more('Mobile number')}
          />
          <Entry
            icon="mail"
            title="Email address"
            hint="Invite using a verified email"
            act={more('Email address')}
          />
          <Entry icon="grid" title="Show my QR code" hint="Pair two phones nearby" act={link} />
          <Entry
            icon="link"
            title="Create invitation link"
            hint="Send by message or email"
            act={link}
          />
          <Line />
          <Button kind="soft" icon="camera" title="Scan a QR code" act={more('Scan QR code')} />
        </>
      )
    case 'Email address':
    case 'Mobile number': {
      const email = title === 'Email address',
        address = email ? value.trim() : value.replace(/[ ()-]/g, '')
      return (
        <>
          <Note>
            {email ? 'Enter their email address.' : 'Use the country code, including the + sign.'}{' '}
            Registered members receive a private in-app request.
          </Note>
          <Input
            placeholder={email ? 'name@example.com' : '+91 98765 43210'}
            value={value}
            onChangeText={change}
            keyboardType={email ? 'email-address' : 'phone-pad'}
          />
          <Button
            title="Send invitation"
            icon="send"
            disabled={!(email ? /^[^ @]+@[^ @]+\.[^ @]+$/ : /^\+\d{8,15}$/).test(address)}
            act={() =>
              exit(
                'invite',
                { address, circle: mine ? s.circle : null },
                live
                  ? 'If the account is eligible, it will receive your request.'
                  : 'Demo only · no invitation sent',
              )
            }
          />
          <Button title="Other ways to connect" act={more('Add connection')} kind="text" />
        </>
      )
    }
    case 'Scan QR code':
      return <Scanner />
    case 'Invitation link':
      return (
        <>
          <View style={[center, { backgroundColor: '#fff', borderRadius: 16, paddingVertical: 20 }]}>
            <QRCode value={s.link} size={200} />
          </View>
          <Note>
            {live
              ? 'Use once within 10 minutes. The recipient must approve before sharing starts.'
              : 'This example code does not connect real devices.'}
          </Note>
          {live ? (
            <>
              <Button
                title="Share link"
                icon="share-2"
                act={() =>
                  job(async () => {
                    await Share.share({ message: s.link })
                  })
                }
              />
              <Button
                title="Copy link"
                icon="copy"
                kind="soft"
                act={() =>
                  job(async () => {
                    await Clipboard.setStringAsync(s.link)
                    toast('Copied')
                  })
                }
              />
            </>
          ) : (
            <Button
              title="Preview a request"
              act={() => {
                set({ sheet: 'Open invitation', token: 'demo' })
              }}
            />
          )}
        </>
      )
    case 'Open invitation':
      return (
        <>
          <Note>
            Review this request before choosing whether to share. Opening it won’t send your location.
          </Note>
          <Button
            title="Review request"
            act={() =>
              job(async () => {
                await update('redeem', { token: s.token })
                navigate('Connections')
              })
            }
          />
          <Button title="Cancel" kind="text" act={close} />
        </>
      )
    case 'Sharing request':
      return r ? (
        <>
          <T w={3} size={18}>
            {r.name} wants to see your location.
          </T>
          <Note>
            {r.circle ? 'Accepting also joins ' + r.circle + '. ' : ''}Only accept if you recognize this
            person. LiveTrack will request location access and send this device’s updates to your
            account and this viewer.
          </Note>
          <Label>Share for</Label>
          <Options labels={['1 hour', '8 hours', '1 day', '7 days']} selected={option} act={choose} />
          {!!self.historyDays && (
            <Entry
              icon="clock"
              title="Include new history"
              right={<Toggle value={history} act={historyOn} label="Include history" />}
            />
          )}
          {self.alerts && (
            <Entry
              icon="map-pin"
              title="Allow place alerts"
              right={<Toggle value={alerts} act={alertsOn} label="Allow place alerts" />}
            />
          )}
          <Button
            title="Accept & share"
            act={() =>
              exit(
                'answer',
                { id: r.id, accept: true, minutes: minutes[option], history, alerts },
                'Sharing enabled',
              )
            }
          />
          <Button
            title="Decline"
            kind="soft"
            act={() => exit('answer', { id: r.id, accept: false, minutes: 1 })}
          />
        </>
      ) : (
        <Note>Request expired.</Note>
      )
    case 'Location access':
      return (
        <>
          <Entry
            icon="shield"
            title="You're in control"
            hint="No one gets access just by knowing your phone number or email."
          />
          <Note>
            Allow location to update this device on your own map. Only viewers you approve can see new
            updates. Stopped permissions stay revoked.
          </Note>
          <Note>
            {s.background
              ? 'Background updates are enabled in Settings.'
              : 'Updates pause when the app is in the background.'}
          </Note>
          <Button
            title="Enable location"
            icon="map-pin"
            act={() => exit('sharing', { ...sharing, active: true })}
          />
          <Button title="Keep it off" kind="text" act={close} />
        </>
      )
    case 'Sharing':
      return (
        <>
          <Note>
            {self.paused
              ? 'Your location is hidden. Resume to share with the people below until their approvals expire.'
              : 'These people can see this phone’s location. Removing access takes effect on the server immediately when online.'}
          </Note>
          {data.viewers
            .filter((v) => !expires(v))
            .map((v) => (
              <Entry
                key={v.id}
                icon="user"
                title={v.name}
                hint={'Until ' + new Date(v.expiresAt!).toLocaleString()}
                right={
                  <Round
                    label={'Revoke ' + v.name}
                    icon="user-minus"
                    act={() =>
                      job(async () => {
                        await update('-viewers/' + v.id)
                        toast('Access revoked')
                      })
                    }
                  />
                }
              />
            ))}
          {!data.viewers.length && <T w={2}>No active viewers</T>}
          {self.active && (
            <Button
              title={self.paused ? 'Resume sharing' : 'Pause sharing'}
              icon={self.paused ? 'play' : 'pause'}
              kind="soft"
              act={() => exit(self.paused ? 'resume' : 'pause')}
            />
          )}
          {self.active ? (
            <Button
              kind="red"
              title="Stop sharing"
              act={() =>
                exit('sharing', { ...sharing, active: false, alerts: false }, 'Sharing stopped')
              }
            />
          ) : (
            <Button title="Enable location" act={more('Location access')} />
          )}
          <Entry icon="settings" title="Tracking settings" act={more('Settings')} />
        </>
      )
    case 'Circles':
      return (
        <>
          <Note>
            Choose who appears on your map. Circle membership alone never grants location access.
          </Note>
          {[
            { name: 'My devices', id: '@devices' },
            { name: 'All connections', id: '' },
            ...data.circles,
          ].map((item) => (
            <Entry
              key={item.id}
              title={item.name}
              icon={item.id === s.circle ? 'check-circle' : 'users'}
              act={() => {
                navigate('Map')
                set({ circle: item.id })
              }}
            />
          ))}
          <Button title="Create circle" icon="plus" act={more('Create circle')} />
          {circle && (
            <>
              <Label>{circle.name}</Label>
              {mine && <Entry icon="user-plus" title="Invite a member" act={more('Add connection')} />}
              {data.members
                .filter((m) => m.circleId === circle.id)
                .map((m) => (
                  <Entry
                    key={m.memberId}
                    icon="user"
                    title={m.name}
                    right={
                      mine ? (
                        <Round
                          icon="user-minus"
                          label="Remove member"
                          act={() => set({ sheet: 'Remove member', selected: m.memberId })}
                        />
                      ) : null
                    }
                  />
                ))}
              <Entry
                icon="log-out"
                red
                title={mine ? 'Delete circle' : 'Leave circle'}
                act={() => set({ sheet: 'Leave circle', selected: data.uid })}
              />
            </>
          )}
        </>
      )
    case 'Remove member':
    case 'Leave circle':
      return (
        <>
          <Note>
            {mine && s.selected === data.uid
              ? 'Delete this group? Individual permissions are managed separately under Sharing.'
              : 'Leaving or removing this member also revokes their sharing with the circle owner.'}
          </Note>
          <Button
            title="Confirm"
            kind="red"
            act={() => exit('-circles/' + s.circle + '/' + s.selected)}
          />
        </>
      )
    case 'Create circle':
      return (
        <>
          <Input
            maxLength={50}
            placeholder="Family, friends, teammates…"
            value={value}
            onChangeText={change}
          />
          <Button
            disabled={!value.trim()}
            title="Create circle"
            act={() =>
              job(async () => {
                await update('circles', { name: value.trim() })
                close()
              })
            }
          />
        </>
      )
    case 'Places':
      return (
        <>
          <Note>Get arrival and departure alerts only for members who allow them.</Note>
          {data.zones.map((z) => (
            <View key={z.id} style={[row, { gap: 6 }]}>
              <View style={{ flex: 1 }}>
                <Entry
                  icon="map-pin"
                  title={z.name}
                  hint={z.radius + ' m radius'}
                  right={
                    <Toggle
                      label={z.name}
                      value={z.enabled}
                      act={() => job(() => update('zones/' + z.id))}
                    />
                  }
                />
              </View>
              <Round
                label={'Delete ' + z.name}
                icon="trash-2"
                act={() => job(() => update('-zones/' + z.id))}
              />
            </View>
          ))}
          <Button title="Add place" icon="plus" act={() => set({ sheet: '', pick: true, pin: here })} />
        </>
      )
    case 'New place':
      return (
        <>
          <Input placeholder="Place name" maxLength={50} value={value} onChangeText={change} />
          <Note>
            {s.pin?.lat.toFixed(5)}, {s.pin?.lng.toFixed(5)}
          </Note>
          <Options labels={['100 m', '250 m', '500 m', '1 km']} selected={option} act={choose} />
          <Button
            disabled={!s.pin || !value.trim()}
            title="Save place"
            act={() =>
              exit(
                'zones',
                {
                  name: value.trim(),
                  lat: s.pin?.lat,
                  lng: s.pin?.lng,
                  radius: [100, 250, 500, 1000][option],
                },
                'Place saved',
              )
            }
          />
        </>
      )
    case 'My devices':
      return (
        <>
          {data.devices
            .filter((d) => d.model !== 'LiveTrack Web')
            .map((d) => (
              <Entry
                key={d.id}
                icon="smartphone"
                title={d.name + (d.id === data.device ? ' · This phone' : '')}
                hint={d.model + ' · ' + when(d.recordedAt || d.lastSeen)}
                act={() => detail(d)}
              />
            ))}
        </>
      )
    case 'Remove device':
    case 'Sign out':
    case 'Delete account':
    case 'Delete history': {
      const historyOnly = title === 'Delete history',
        account = title === 'Delete account',
        signout = title === 'Sign out'
      return (
        <>
          <Note>
            {historyOnly
              ? 'Permanently delete all saved trips on this phone?'
              : account
                ? 'Permanently delete your account and all associated devices, invitations and saved locations?'
                : signout && Platform.OS === 'web'
                  ? 'This ends your browser session. Your phones stay registered.'
                  : 'This ends sharing and removes the device and its history from this account.'}
          </Note>
          <Button
            title={title}
            kind="red"
            act={() =>
              job(async () => {
                if (account || signout) {
                  await stop(true)
                  if (signout && Platform.OS === 'web')
                    await api('-devices/' + data.device).catch(() => {})
                  else await api(account ? '-account' : '-devices/' + data.device)
                  close()
                  await logout()
                } else {
                  await update(historyOnly ? '-history' : '-devices/' + s.selected)
                  close()
                  toast(historyOnly ? 'History deleted' : 'Device removed')
                }
              })
            }
          />
          <Button kind="text" title="Cancel" act={close} />
        </>
      )
    }
    case 'Privacy':
      return (
        <>
          <Entry
            icon="users"
            title="Who can see me"
            hint={data.viewers.length + ' permissions'}
            act={more('Sharing')}
          />
          <Label>Save location history</Label>
          <Note>
            Save trips while this phone is active. Sharing history needs separate approval. Turning this
            off stops new entries.
          </Note>
          <Options
            labels={['Off', '1 day', '7 days', '30 days']}
            selected={days.indexOf(sharing.days)}
            act={(i) => job(() => update('sharing', { ...sharing, days: days[i] }))}
          />
          <Entry
            icon="map-pin"
            title="Allow place alerts"
            hint="You still approve each viewer separately."
            right={
              <Toggle
                label="Enable place alerts"
                value={sharing.alerts}
                act={(alerts) => job(() => update('sharing', { ...sharing, alerts }))}
              />
            }
          />
          <Entry icon="trash-2" title="Delete saved trips" act={more('Delete history')} red />
          {live && <Entry icon="user-x" title="Delete account" act={more('Delete account')} red />}
        </>
      )
    case 'Settings':
      if (self.paused || self.activeUntil)
        return <Button title="Manage current sharing session" act={more('Sharing')} />
      return (
        <>
          <Label>Moving update interval</Label>
          <Options
            labels={['10 sec', '15 sec', '30 sec', '60 sec']}
            selected={[10, 15, 30, 60].indexOf(s.seconds)}
            act={(i) =>
              job(async () => {
                const seconds = [10, 15, 30, 60][i]
                if (self.active) await start(s.background, seconds)
                prefer({ seconds })
              })
            }
          />
          <Note>
            Updates slow down when you’re still. Android battery settings, signal and connectivity can
            delay them.
          </Note>
          <Entry
            icon="navigation"
            title="Background sharing"
            hint="Requires separate Android permission."
            right={
              <Toggle
                label="Background sharing"
                value={s.background}
                act={(on) =>
                  on
                    ? open('Background access')
                    : job(async () => {
                        if (self.active) await start(false, s.seconds)
                        prefer({ background: false })
                      })
                }
              />
            }
          />
          {live && (
            <Entry
              icon="bell"
              title="Enable notifications"
              act={() =>
                job(async () => {
                  await register(true)
                  toast('Notifications enabled')
                })
              }
            />
          )}
          <Entry icon="shield" title="Privacy & security" act={more('Privacy')} />
        </>
      )
    case 'Background access':
      return (
        <>
          <Note>
            LiveTrack can update your map while the phone is locked. A persistent notification appears
            while background sharing runs. Choose “Allow all the time” in Android settings if you agree.
          </Note>
          <Note>
            Use Stop sharing to turn off updates. Android may pause or stop them to save power.
          </Note>
          <Button
            title="Allow background updates"
            disabled={!self.active}
            act={() =>
              job(async () => {
                await start(true, s.seconds)
                prefer({ background: true })
                close()
              })
            }
          />
          {!self.active && (
            <Button title="Enable foreground location first" act={more('Location access')} />
          )}
          <Button kind="text" title="Cancel" act={close} />
        </>
      )
    case 'Trusted contacts':
      return (
        <>
          <Note>
            Choose connections to receive your SOS location. They won’t receive regular updates unless
            you grant access.
          </Note>
          {people.map((q) => (
            <Entry
              key={q.id}
              icon="heart"
              title={q.name}
              right={
                <Toggle
                  label={q.name}
                  value={data.contacts.some((v) => v.id === q.id)}
                  act={(trusted) => job(() => update('contacts', { id: q.id, trusted }))}
                />
              }
            />
          ))}
          {!people.length && <Button title="Add a connection" act={more('Add connection')} />}
          <Button title="Done" act={close} />
        </>
      )
    case 'SOS':
      return (
        <>
          <T w={3} size={19} color={c.danger}>
            {live ? 'Send an SOS?' : 'Practice SOS · demo only'}
          </T>
          <Note>
            {live
              ? 'Send a timestamped map location to your trusted contacts. Delivery isn’t guaranteed.'
              : 'No messages or location will be sent.'}{' '}
            This does not contact emergency services.
          </Note>
          <Entry
            icon="heart"
            title="Trusted contacts"
            hint={data.contacts.map((q) => q.name).join(', ') || 'Choose at least one person'}
            act={more('Trusted contacts')}
          />
          <Entry
            icon="navigation"
            title="Share live for 15 minutes"
            hint="Stop at any time under Sharing."
            right={<Toggle label="Emergency sharing" value={alerts} act={alertsOn} />}
          />
          <Button
            title={live ? 'Send SOS now' : 'Simulate SOS'}
            disabled={!data.contacts.length}
            kind="red"
            act={() =>
              job(async () => {
                if (live) await update('sos', { point: await getFix(), live: alerts })
                close()
                toast(
                  live
                    ? 'SOS received by server. Delivery is not guaranteed.'
                    : 'Demo complete · nothing was sent',
                )
              })
            }
          />
          <Button title="Cancel" act={close} kind="text" />
        </>
      )
    default:
      return null
  }
}
