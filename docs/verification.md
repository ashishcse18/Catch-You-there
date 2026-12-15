# Verification notes

The Java API compiled with release target 21 on a local JDK 23. PostgreSQL 16.4 ran on a private loopback port for tests. The integration tests use real SQL migrations, mocked identity verification, Spring Security and MockMvc. They cover refusal without a session, another user's attempt to accept a request or remove a device, consent, pausing and resuming, single-use redemption, revocation, trip visibility and zone transitions. The STOMP test checks the inbound subscription interceptor. It does not establish a real TLS session.

The client checks include TypeScript, Expo package compatibility, Jest component and state tests, and Expo bundle exports. Web UI review used sample data. The Android export is JavaScript bytecode and assets. A signed APK and real Firebase, OAuth, FCM and GPS behavior require a configured Android build. See [the device checklist](android.md).

## Before a release

- The npm dependency review reported 35 moderate and 5 high findings after updating gRPC and PostCSS dependencies. The high findings involve decode-uri-component, query-string, expo-router, image-size and tar. Counts include related packages and build tooling. Upgrade and retest these dependency chains before publishing. Do not apply a forced major-version rewrite without a native compatibility check.
- The current implementation uses Firebase verification and a per-installation secret. A removed device must sign in again and obtain a fresh installation key. The server has process-local throttles. Add distributed limits at the ingress when scaling and configure Firebase OTP abuse protections.
- Automated tests do not simulate Android power management or loss of network during device reboot. Validate both physical-device behavior and signing with your own provider projects. The browser demo never connects to the live service.
- Keep the operating limits and privacy disclosures visible. The sample map is bounded and illustrative. Live maps use Google Maps. Demo portraits stand in for users. Real members without a supplied image use their initial.
