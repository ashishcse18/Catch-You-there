const live = !!process.env.EXPO_PUBLIC_API_URL
if (process.env.LIVETRACK_REQUIRE_LIVE === '1' || process.env.EAS_BUILD_PROFILE === 'production') {
  const api = new URL(process.env.EXPO_PUBLIC_API_URL || 'http://localhost')
  if (api.protocol !== 'https:' || api.origin !== process.env.EXPO_PUBLIC_API_URL ||
      /(^|\.)(localhost|example\.com)$|^127\./i.test(api.hostname)) {
    throw Error('Production requires EXPO_PUBLIC_API_URL with a real HTTPS origin and no trailing slash.')
  }
  for (const key of ['GOOGLE_MAPS_API_KEY', 'EXPO_PUBLIC_GOOGLE_CLIENT_ID', 'GOOGLE_SERVICES_JSON']) {
    if (!process.env[key]?.trim()) throw Error('Missing production configuration: ' + key)
  }
}
module.exports = {
  name: 'LiveTrack',
  slug: 'livetrack',
  scheme: 'livetrack',
  version: '1.0.0',
  orientation: 'default',
  userInterfaceStyle: 'automatic',
  newArchEnabled: true,
  icon: './assets/icon.png',
  android: {
    package: 'app.livetrack.mobile',
    edgeToEdgeEnabled: true,
    ...(live
      ? { googleServicesFile: process.env.GOOGLE_SERVICES_JSON || './google-services.json' }
      : {}),
    config: { googleMaps: { apiKey: process.env.GOOGLE_MAPS_API_KEY || '' } },
    permissions: ['android.permission.POST_NOTIFICATIONS'],
    blockedPermissions: ['android.permission.RECORD_AUDIO'],
  },
  web: { bundler: 'metro', output: 'single', favicon: './assets/icon.png' },
  plugins: [
    'expo-router',
    'expo-secure-store',
    'expo-font',
    'expo-camera',
    'expo-notifications',
    ['expo-splash-screen', { image: './assets/icon.png', imageWidth: 96, backgroundColor: '#fafaff' }],
    [
      'expo-location',
      { isAndroidBackgroundLocationEnabled: true, isAndroidForegroundServiceEnabled: true },
    ],
    ...(live
      ? [
          '@react-native-firebase/app',
          '@react-native-firebase/auth',
          '@react-native-google-signin/google-signin',
        ]
      : []),
  ],
  extra: { live, mapsConfigured: !!process.env.GOOGLE_MAPS_API_KEY },
}
