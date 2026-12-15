# Android builds

## Configure the project

1. Install Node, Android Studio, an Android SDK with platform 36, a matching emulator with Google Play services or an authorized Android phone, and JDK 17 for Android tooling. The backend separately targets Java 21.
2. Register `app.livetrack.mobile` in Firebase. Add SHA-1 and SHA-256 fingerprints for each development, preview and production signing key. Enable the desired providers. Use Firebase test numbers while developing. Download the Android client configuration as `mobile/google-services.json`.
3. Enable Maps SDK for Android in Google Cloud. Restrict your Maps key to that SDK and your Android package with its signing fingerprints.
4. Copy `mobile/.env.example` to `mobile/.env`. Set the HTTPS origin without a trailing /api, Google web OAuth client ID and restricted Maps key. For remote builds supply equivalent EAS environment values and a file variable named GOOGLE_SERVICES_JSON. Only the Android client configuration belongs here. The backend Admin credential must remain private.
5. Run `npm ci` inside mobile. Rebuild native Android whenever you change credentials or plugins. The Firebase and Google sign-in plugins are enabled when a backend URL is supplied.

## Local development

```powershell
npx.cmd expo run:android
npx.cmd expo start --dev-client
```

Use an Expo development build for background service checks. Expo Go lacks the required native configuration. With no API URL, the Android client uses the same bundled demo as the browser.

## APK and store bundle

From mobile, sign into your own EAS account and configure your EAS project. Set its environment values first. These commands send source to EAS and may consume build credits.

```powershell
npx.cmd eas-cli login
npx.cmd eas-cli init
npx.cmd eas-cli build --platform android --profile preview
```

The preview profile produces an installable APK. Download it from your EAS build page. The production profile targets a signed Android App Bundle. Keep your signing key and service credentials private. A local debug APK is generated under `android/app/build/outputs/apk/debug` by the native debug build.

## Physical device checklist

- Sign in with email verification, phone test OTP and Google. Verify an expired session and a removed device lose access.
- Confirm a new install requests no GPS permission on login. Start sharing while denying GPS. Verify neither fixes nor background requests appear.
- Log in on a second phone and test an invitation by verified address, then decline. Confirm the requester sees no coordinates. Repeat with an approved QR or link. Verify replay and expiry fail.
- Approve a short session. Check the first new fix, last-known indicator, accuracy and directions. Revoke while the other phone stays on the map. Verify the marker disappears and API requests no longer disclose the fix.
- Enable background access separately from Settings. Confirm the persistent notification, locked-screen behavior, Android restrictions and stop action. Revoke permission in OS settings and test again.
- Go offline, then reconnect. Confirm only a recent, permitted fix is retried. Stop offline and reconnect to verify pending revocation.
- Test history and zone permissions separately. Verify deletion and exports. Use consenting test contacts only for SOS. Confirm they see a timestamped map link, and verify revocation and expiry.
