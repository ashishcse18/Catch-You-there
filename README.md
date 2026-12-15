# LiveTrack

For deployment, follow the [Android service checklist](docs/go-live.md) and [web finder and monthly plan setup](docs/finder.md). The repository contains source. Build the web client once before using the Windows launcher.

LiveTrack starts with an empty account state. Devices appear after authentication and registration. Location pins require a GPS reading from an authorized phone.

## Run the preview

On Windows, if you have the prebuilt client and Node.js installed, double-click **Start LiveTrack.cmd**. Leave the terminal open. The [verification notes](docs/verification.md) describe the tests, known dependency advisories and remaining device checks.

Use Node 22 or 24 and npm. In PowerShell run

```powershell
Set-Location mobile
npm.cmd ci
npm.cmd run build:web
npm.cmd run preview
```

Open [LiveTrack on this computer](http://127.0.0.1:8087). This local HTTP server shows the setup screen only. To sign in, configure Firebase and serve the web build, API and WebSocket on the same HTTPS origin. Rebuild after changing mobile/.env. Map outages show an error.

## Project layout

| Directory | Purpose |
| --- | --- |
| [mobile](mobile) | Expo Router, TypeScript, Android integrations and responsive web viewer |
| [backend](backend) | Java 21, Spring Boot, Firebase Admin and STOMP |
| [database](database/README.md) | Schema notes and retention |
| [infrastructure](infrastructure) | Docker Compose, Postgres, optional Redis and TLS proxy example |
| [docs](docs) | [Architecture](docs/architecture.svg), [API](docs/api.md), [Postman](docs/LiveTrack.postman_collection.json), [Android setup](docs/android.md) |

## Run a private backend

1. Create a Firebase project with email/password, phone and Google authentication. Protect SMS enrollment with Firebase app verification, a region policy, SMS quotas and billing alerts. Enable Cloud Messaging. Keep the Admin service account JSON outside version control. Never put it in the app.
2. Copy `infrastructure/.env.example` to `infrastructure/.env`. Set a random database password, the path of your private service account file, and your exact HTTPS origin. Make the mounted file readable by the container's non-root user. Start Docker and run the following in the project root.

```powershell
docker compose --env-file infrastructure/.env -f infrastructure/compose.yaml up --build -d
```

3. Put a TLS reverse proxy on the same host in front of loopback port 8080. The [Caddyfile](infrastructure/Caddyfile) uses the `LIVETRACK_HOST` environment variable, for example `api.example.com`. Accept forwarding headers only from that trusted proxy. Proxy the WebSocket upgrade on /ws. Keep the database private. Do not expose the Spring port directly.
4. Follow [Android setup](docs/android.md) for a development client or APK. Test with two Firebase test accounts and two devices before using real locations.

To use Maven directly, set `DATABASE_URL` to a PostgreSQL JDBC URL, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `GOOGLE_APPLICATION_CREDENTIALS` and `APP_ORIGIN`. Use Java 21 and Maven 3.9 to run `mvn spring-boot:run` from backend. HTTPS is required by default. For a local TLS proxy set `FORWARDED_HEADERS=framework` and restrict direct network access. Flyway creates the schema on startup.

## Checks

In mobile run `npm run check`, `npm test`, `npx expo install --check` and `npx expo export --platform android`. In backend run `mvn test`. For PostgreSQL integration tests supply a fresh, disposable test database using the database variables above and set `LIVETRACK_TEST_DB=true`. Tests mock Firebase identity and exercise the actual REST filter chain, PostgreSQL, Flyway and access checks. The database tests are skipped without that flag.

## Operating limits

The server uses one Spring instance with in-memory rate limits and a local STOMP broker. Redis in Compose is optional and unused. Requests to email and phone identifiers create in-app invitations for registered accounts. There is no outgoing SMS or email delivery service for invitations. Firebase handles OTP, verification and password reset. Pairing links use a custom URI scheme and require the app. Use verified Android App Links on a domain you control before public deployment.

Location readings may stop under Android power management, stale permissions, loss of network or forced termination. Only the newest recent fix is retried in memory. The map estimates online status from a fix less than two minutes old. Stopping disables the local collector first. If disconnected, the server cannot revoke remote access until reconnection or expiry. An offline viewer may already possess a previous fix. A notification and an SOS have no guaranteed delivery. This app does not call emergency services.

This is a development project. Before public use, review dependencies and platform policies, configure provider quotas and monitoring, review data protection requirements, exercise the physical-device checklist, and audit deployment and authorization. Do not rely on this preview for personal safety.

## Credits

Web map data by [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under ODbL. Inter is supplied by Expo Google Fonts. The supplied architecture diagram is preserved in docs.
