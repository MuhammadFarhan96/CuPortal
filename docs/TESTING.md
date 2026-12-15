# Verification guide

```powershell
npm.cmd test
npm.cmd run lint
npm.cmd run test:rules
npm.cmd run doctor
npx.cmd expo install --check
npm.cmd run bundle
npm.cmd run check:live
npm.cmd run start:live -- --clear --lan
```

The rules command starts isolated Auth, Firestore and Realtime Database emulators. It seeds the demo project automatically within the test run and exercises both allowed and denied requests. Use the exact demo project ID and avoid running a second emulator instance on the same ports. Firebase CLI may download emulator binaries the first time.

The live check confirms the intended project, probes the Auth provider with a nonexistent address, and tests that both databases reject anonymous reads. It creates no account and writes no academic records.

## Native and live acceptance checks

1. Open the welcome screen on an SDK 58 Expo Go device. Verify safe areas, keyboard behavior, navigating back, theme switching and password recovery.
2. Sign in once with each emulator role. Confirm the Home, Workspace and Updates tabs along with the drawer and profile button. Pull to refresh on an empty database and when the network is interrupted.
3. In Admin, add a temporary account, verify the admin session persists, test a wrong portal and a disabled account, and exercise enrollment and both marks and attendance locks.
4. In Faculty, enter theory and lab records, then create an assignment with a small file. In Student, download the file and submit a solution. Grade and download it as Faculty and read the feedback as Student. Repeat with a 3 MB file and an interrupted upload.
5. Schedule overlapping papers for each conflict condition, then publish a conflict-free paper and confirm the right class receives an update.
6. Apply for leave with and without a file. Approve one request and reject another, then confirm the approved dates appear in attendance.
7. Publish a semester result and confirm GPA and CGPA against an independent credit-weighted calculation.
8. After configuration, repeat the activation and verification steps on your Spark project with authorized test addresses.
9. Configure a semester start and duration. Open two same-day theory lectures and a lab, mark students, and compare weekly counts against the results. Check a scheduled future lecture, a cancelled past lecture, approved staff leave, and a teacher's own lecture view. Try a weekly class lock, a course lock, a section lock and a date-range lock using separate administrator and faculty sessions.
10. Force-close Expo Go and reopen CuPortal to check Firebase session persistence. Sign out, return to the portal picker, and confirm the previous user's protected data is no longer shown.
11. In Expo Go, upload a representative PDF, Office file, image, and ZIP through the appropriate role. Verify progress, file opening through the native share sheet, rejected mismatched file content and interrupted-upload cleanup.
12. For a live release, verify the Console project ID, Spark plan, default databases, signed-off security rules and ready composite indexes. Use verified accounts under your control. Keep real university records out of the emulator demonstration.

Current execution results are in [TEST_EVIDENCE.md](TEST_EVIDENCE.md).
