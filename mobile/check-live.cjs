// Inspect local Android configuration without printing credentials or contacting providers.
const fs = require('node:fs')
const path = require('node:path')
process.chdir(__dirname)
if (fs.existsSync('.env')) process.loadEnvFile('.env')
process.env.LIVETRACK_REQUIRE_LIVE = '1'
try {
  const config = require('./app.config.js')
  const file = path.resolve(config.android.googleServicesFile)
  if (!fs.existsSync(file)) throw Error('Download the Android google-services.json file from Firebase.')
  const data = JSON.parse(fs.readFileSync(file, 'utf8'))
  const client = data.client?.find(c => c.client_info?.android_client_info?.package_name === config.android.package)
  if (!client) throw Error('Register app.livetrack.mobile in Firebase and download its configuration.')
  if (!client.oauth_client?.some(c => c.client_type === 3 && c.client_id === process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID))
    throw Error('Check the web OAuth client ID and download updated Firebase configuration after enabling Google sign-in.')
  console.log('Client settings match locally. Test API connectivity, provider permissions and signing on Android.')
} catch (error) {
  console.error(error instanceof SyntaxError ? 'Invalid Firebase client JSON.' : error.message)
  process.exitCode = 1
}
