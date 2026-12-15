# Windows and Expo Go setup

1. Install a supported Node.js release and open this directory in VS Code. Expo SDK 58 supports Node 22.13+ on the 22 line and Node 24.3+ on the 24 line. Install Java 21 or newer for the Firebase emulators.
2. Open the integrated PowerShell terminal and run `node -v`, `npm.cmd -v`, `java -version` and `npm.cmd ci`. Use `npm.cmd` and `npx.cmd` if PowerShell restricts unsigned script shims.
3. For local accounts, follow [DEMO_GUIDE.md](DEMO_GUIDE.md). For your own Spark database, follow [FIREBASE_SETUP.md](FIREBASE_SETUP.md).
4. Run `npm.cmd start`. Install the SDK 58-compatible Expo Go app for your platform and complete its sign-in if required. Join the same network as the PC and open the QR code in Expo Go on Android or Camera on iOS.
5. For a phone using the local emulators, set `EXPO_PUBLIC_EMULATOR_HOST` in `.env.local` to the PC's LAN address and restart Metro. For a local Android emulator use `10.0.2.2` when it provides host loopback access. Never place a service-account key in this file.

| Symptom | Check |
| --- | --- |
| QR opens but cannot reach Metro | Verify the PC and phone are on the same reachable LAN. Check port 8081 and any network isolation. |
| Expo Go reports incompatible project | Confirm SDK 58 support and run `npx.cmd expo install --check`. |
| Sign-in is disabled by a setup message | Add the public Firebase configuration or a development emulator host, then restart Metro. |
| Auth emulator is reachable but Firestore fails | Check that ports 9099, 8080 and 9000 are available on the PC's LAN address. |
| Signed in and awaiting authorization | Refresh email verification, check the selected portal and confirm a matching active `users/{uid}` record. |
| An emulator port is already in use | Identify the service using the port before restarting the Firebase emulators. |
| Download fails integrity checks | Re-upload the original attachment and verify the new file through its academic record. |

Official Expo instructions cover the current SDK and compatible Expo Go builds. [Expo SDK 58](https://expo.dev/changelog/sdk-58) · [Expo Go](https://expo.dev/expo-go)
