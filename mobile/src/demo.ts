import { colors, Data, empty, Fix } from './model'
const ago = (min: number) => new Date(Date.now() - min * 60000).toISOString()
export function example(): Data {
  const people = [
    {
      name: 'Emma Wilson',
      id: 'emma',
      ownerId: 'emma',
      photo: require('../assets/women44.jpg'),
      place: 'At work',
      lat: 37.787,
      lng: -122.43,
      battery: 82,
      recordedAt: ago(0.2),
      accuracy: 12,
      allowHistory: true,
      tint: colors[1],
    },
    {
      name: 'James Wilson',
      id: 'james',
      ownerId: 'james',
      photo: require('../assets/men46.jpg'),
      place: 'On the move',
      lat: 37.779,
      lng: -122.4,
      battery: 64,
      recordedAt: ago(1),
      speed: 8.2,
      accuracy: 23,
      tint: colors[2],
    },
    {
      name: 'Olivia Wilson',
      id: 'olivia',
      ownerId: 'olivia',
      photo: require('../assets/women68.jpg'),
      place: 'Golden Gate Park',
      lat: 37.766,
      lng: -122.455,
      battery: 32,
      recordedAt: ago(18),
      accuracy: 15,
      tint: colors[3],
    },
  ]
  return {
    ...empty,
    uid: 'alex',
    name: 'Alex Wilson',
    device: 'phone',
    devices: [
      {
        id: 'phone',
        ownerId: 'alex',
        model: 'Pixel 9',
        active: true,
        historyDays: 7,
        alerts: false,
        name: 'Pixel 9',
        photo: require('../assets/men32.jpg'),
        place: 'At home',
        lat: 37.766,
        lng: -122.418,
        battery: 96,
        recordedAt: ago(0.05),
        accuracy: 8,
        tint: colors[0],
      },
      {
        id: 'tablet',
        ownerId: 'alex',
        name: 'My tablet',
        model: 'Galaxy Tab',
        lat: 37.772,
        lng: -122.41,
        battery: 43,
        recordedAt: ago(85),
      },
    ],
    people,
    viewers: people.slice(0, 2).map(({ name, id }) => ({ name, id, expiresAt: ago(-720) })),
    contacts: [{ name: 'Emma Wilson', id: 'emma' }],
    circles: [{ id: 'family', ownerId: 'alex', name: 'My Family' }],
    members: people.map((p) => ({ memberId: p.id, name: p.name, circleId: 'family' })),
    requests: [{ id: 'sam', name: 'Sam Carter' }],
    zones: [{ id: 'home', name: 'Home', lat: 37.766, lng: -122.418, radius: 200, enabled: true }],
    notifications: [
      { id: '1', body: 'Emma arrived at work', createdAt: ago(22) },
      { id: '2', body: 'James accepted your request', createdAt: ago(134), readAt: ago(74) },
    ],
  }
}
export function demoTrip(date: Date): Fix[] {
  const start = new Date(date)
  start.setHours(8, 12, 0, 0)
  return [
    [37.766, -122.418],
    [37.771, -122.419],
    [37.773, -122.422],
    [37.776, -122.42],
    [37.782, -122.421],
    [37.781, -122.429],
    [37.787, -122.43],
  ].map(([lat, lng], i) => ({
    lat,
    lng,
    recordedAt: new Date(start.getTime() + i * 240000).toISOString(),
    place: i === 0 ? 'Home' : i === 6 ? 'Work' : i === 3 ? 'Civic Center' : undefined,
  }))
}
export function simulate(old: Data, op: string, b: any) {
  let d: Data = JSON.parse(JSON.stringify(old))
  const dev = d.devices[0],
    id = String(Date.now())
  const key = op.split('/')[1]
  if (op === 'sharing') {
    Object.assign(dev, { active: b.active, paused: false, historyDays: b.days, alerts: b.alerts })
    if (!b.active) {
      d.viewers = []
      delete dev.lat
      delete dev.lng
      delete dev.recordedAt
      dev.place = 'Sharing off'
    } else if (!dev.lat)
      Object.assign(dev, { lat: 37.766, lng: -122.418, recordedAt: ago(0), place: 'At home' })
  }
  if (op === 'pause') {
    dev.paused = true
    delete dev.lat
    delete dev.lng
    delete dev.recordedAt
    dev.place = 'Paused'
  }
  if (op === 'resume')
    Object.assign(dev, {
      paused: false,
      lat: 37.766,
      lng: -122.418,
      place: 'At home',
      recordedAt: ago(0),
    })
  if (op === 'read') d.notifications.forEach((n) => (n.readAt = ago(0)))
  if (op === 'answer') {
    const r = d.requests.find((r) => r.id === b.id)!
    if (b.accept) {
      d.viewers.push({ ...r, expiresAt: ago(-b.minutes) })
      dev.active = true
      Object.assign(dev, { lat: 37.766, lng: -122.418, recordedAt: ago(0), place: 'At home' })
    }
    d.requests = d.requests.filter((q) => q.id !== b.id)
  }
  if (op === 'redeem') d.requests.unshift({ name: 'Demo member', id })
  if (op === 'zones') d.zones.push({ ...b, id, enabled: true })
  if (op.startsWith('zones/'))
    d.zones.forEach((z) => {
      if (z.id === key) z.enabled = !z.enabled
    })
  if (op === 'circles') d.circles.push({ ...b, id, ownerId: d.uid })
  if (op === 'contacts')
    d.contacts = b.trusted
      ? [
          ...d.contacts,
          { id: b.id, name: [...d.people, ...d.viewers].find((p) => p.id === b.id)?.name || 'Member' },
        ]
      : d.contacts.filter((c) => c.id !== b.id)
  if (op.startsWith('-viewers/')) d.viewers = d.viewers.filter((v) => v.id !== key)
  if (op.startsWith('-devices/')) d.devices = d.devices.filter((v) => v.id !== key)
  if (op.startsWith('-zones/')) d.zones = d.zones.filter((z) => z.id !== key)
  if (op.startsWith('-circles/')) {
    const member = op.split('/')[2]
    if (member === d.uid) d.circles = d.circles.filter((c) => c.id !== key)
    d.members = d.members.filter((m) => m.circleId !== key || m.memberId !== member)
  }
  return d
}
