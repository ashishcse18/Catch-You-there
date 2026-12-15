# PostgreSQL

The [versioned schema](../backend/src/main/resources/db/migration/V1__livetrack.sql) is also the Flyway migration. The server applies it at startup. Keep that file immutable after deployment and add V2 and later migrations beside it.

The authorized view joins active devices with unexpired, unrevoked grants. A membership row never implies a grant. The server checks read access at query time, including on history reads. The cleanup worker runs once per minute. Current fixes expire after a day, trips after 1, 7 or 30 days, SOS snapshots after 15 minutes, pairing codes after 10 minutes, requests after a day, notifications after 30 days and audit entries after 90 days. Revocation removes access even before cleanup. A disabled device retains no current fix. Turning off history leaves existing trips until expiry or explicit deletion.

Geofence state holds the last observed side of a boundary for each authorized device. Coordinates use WGS84 degrees. Distances use the haversine formula. Redis is optional and is not used for authorization.

Use a dedicated application database. Run integration tests on a separate disposable database. The tests use synthetic identities and roll back changes, but the application runs Flyway at startup.
