# LiveTrack REST and STOMP

All application routes are under /api. Send a Firebase ID token in the Authorization header with the Bearer scheme. Generate 32 random bytes per installation, encode as 64 lowercase hex characters and supply X-Device-Key on every call. The app stores this secret with SecureStore. First registration requires a sign-in within ten minutes and a verified email or phone number. The server stores only a digest of the device secret.

Use [the Postman collection](LiveTrack.postman_collection.json) with a local environment and test accounts. Never export a populated environment. To enable the OpenAPI specification and Swagger UI for a controlled development environment set ENABLE_DOCS=true, restart and visit /v3/api-docs or /swagger-ui/index.html. Keep documentation access private.

| Method and route | Behavior |
| --- | --- |
| POST /register | Register or update the current device and optional FCM token |
| GET /state | Own devices, grants, authorized latest fixes, incoming requests, circles, places, notifications and emergency events |
| POST /invite | Receive the same empty response for all well-formed addresses |
| POST /link, /redeem | Create or consume a single-use code. Redemption creates a pending request |
| POST /answer | Recipient chooses accept, duration in minutes, history and alert flags |
| POST /sharing | Set active, history retention days and alert consent for this device. Disabling revokes all current grants |
| POST /pause, /resume | Temporarily hide the device and its shared history or resume existing unexpired grants |
| DELETE /viewers/{uid} | Revoke a single viewer on this device |
| POST /position | Store an authorized, recent GPS fix on the authenticated device |
| GET /history | Read 24 hours starting at UTC instant start for device. A shared trip starts no earlier than the grant |
| DELETE /history | Erase this device's history |
| POST /zones, POST or DELETE /zones/{id} | Save a place, toggle alerts or delete a place |
| POST /circles, DELETE /circles/{id}/{uid} | Create a circle, leave, remove a member or delete a circle |
| POST /ring/{id}, DELETE /devices/{id} | Notify or remove an owned device |
| POST /contacts, /sos | Manage trusted contacts or send an SOS snapshot with optional live access |
| POST /read, DELETE /account | Mark notifications read or delete the account and its data |

Connect with STOMP over WSS at /ws. Supply the same headers in CONNECT. Only /user/queue/refresh can be subscribed to. The payload sync instructs the connected app to fetch /api/state. This avoids broadcasting coordinates into stale subscriptions. The app also refreshes every 30 seconds and on foreground entry. FCM notifications carry a prompt to open the app, with private location details retrieved over the authenticated API. Rate limiting is per instance. Authorization failures return 401 or 403, validation failures 400, conflicts 409 and throttling 429.
