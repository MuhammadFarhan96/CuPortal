# Test evidence

Verification date — 14 December 2026  
Environment — Windows, Node v24.21.0, npm 11.19.0, Java 25, Expo 58.1.3, React Native 0.88.2 and Firebase JS SDK 12.19.0.

| Check | Observed result |
| --- | --- |
| Live client configuration | All five settings validated for `cuportal-eb37e`. The explicit live launcher separates this project from emulator mode. |
| Firebase CLI target | Authenticated CLI access and the registered Web app were verified in `cuportal-eb37e`. |
| Firebase Auth and Email/Password | The live project endpoint returned HTTP 200. The provider rejected an intentionally nonexistent test address as expected. The probe created no identity. |
| Default Firestore | Created the first Standard, Native mode database in `us-central1`, where the existing RTDB instance resides. CLI metadata confirmed point-in-time recovery is disabled. |
| Firestore rules and indexes | The CLI compiled and released the rules and deployed all four composite indexes plus the chunk-data index exemption to `(default)`. All four composite indexes reported `READY`. An anonymous read returned HTTP 403 after deployment. |
| Realtime Database rules | The private campus rules compiled and were released to `cuportal-eb37e-default-rtdb`. An anonymous campus read returned HTTP 401 after deployment. |
| Unit tests | 15 passed, including live configuration, weekly theory and lab attendance, calculations, academic lock spans and file validation. |
| Emulator workflow and security tests | 14 passed, covering all five roles, scoped records, timetable and assignment writes, draft and published examinations, leave approval, separate Week 16 theory and lab with future attendance Not Marked, and the 3 MB file boundary. |
| Source, Expo Doctor and package compatibility | 52 JavaScript files parsed. Expo Doctor passed 20 of 20 checks, and the SDK package compatibility check passed. |
| Live-mode Expo and Android bundle | Verified the Expo Go manifest for CuPortal SDK 58.0.0 at `exp://192.168.1.9:8081`. The Android development bundle previously returned HTTP 200 on this running server, and the final Android Hermes export passed. |
| First admin and physical-device acceptance | Pending creation, provisioning and email verification of real identities, followed by the physical-device walkthrough in [TESTING.md](TESTING.md). |

## Owner-approved live demo follow-up

The live endpoints again rejected anonymous Firestore and campus reads. The approved Student Auth identity and active profile were created with email verification pending. The import inserted six labeled catalog documents, 262 academic documents, and a private campus notice using create-only conditions. A catalog rerun preserved all six catalog documents and the existing notice.

An authenticated administrative read checked 13 representative live documents, including the student enrollment, theory and lab sessions, Week 16, gradebook values, timetable, coursework, lecture notes, examination date sheet, leave and semester results. This check used the authorized Firebase CLI credentials. The student's own sign-in still requires password setup and verification through the school inbox.

The nine focused unit tests passed, including the live fixture's 16-week structure and future attendance. Syntax checks parsed 56 JavaScript files. The emulator fixture seeded all five roles successfully. No real staff identity or academic profile was modified.

## Final five-portal live demonstration

- Provisioned the five owner-approved fictional Firebase Auth identities and issued their scoped role claims without marking any email as verified. Inserted 267 academic documents into the separate demo namespace, plus the five profiles and a demo campus notice. The earlier student and regular records were preserved.
- Deployed the generated Firestore and Realtime Database rules to `cuportal-eb37e`. The Firebase CLI reported successful releases. All five live Email/Password sign-ins, active profiles, and role-scoped reads passed. Every demo identity was rejected by the regular Firestore and campus paths. The live checks covered separate Week 16 theory and lab sessions, marks, assignments, lecture files, timetable, published date sheets, results, and leave. The original emulator suite covers teacher attendance and leave permissions.
- All 16 unit tests, 14 original emulator tests and the scoped isolation test passed. The isolation test also confirmed that a verified ordinary identity can read its regular scope, that an unverified ordinary identity cannot enter the demo, and that an inactive demo identity loses access.
- Expo Go's live Android bundle returned HTTP 200 with the isolated-workspace code. The same-Wi-Fi phone scan and native rendering are the remaining physical checks.

## Final marks, autofill and login update

- Rotated the five Auth passwords on Firebase. The student login uses the existing project-local Firebase identity and a trusted claim linking it to the original demo student's academic ID. Only the demo profile email and matching private campus access entry changed. Enrollment, attendance, marks, submissions and results retain their original document paths.
- All five new live passwords passed Firebase sign-in. The live Student query returned published marks for the five Theory and Lab categories and read the original Week 1 and Week 16 session records. Regular Firestore and campus reads remained denied for all five demo sessions.
- All 18 unit tests and the scoped Firestore emulator test passed. Category tests cover 16 assessment IDs and distinguish a real zero from an unpublished score. The emulator test confirmed the alias can read its original demo profile and cannot change roles or read regular records.
- Restarted live Expo SDK 58 on `exp://192.168.1.9:8081`. The Android bundle returned HTTP 200 and contained the grouped Marks interface and the Remember demo login control. None of the five new passwords occurred in the bundle. The device password-manager UI and light/dark appearance remain phone checks.

## Portal and academic refresh

- The live Firestore readback verified the personalized student profile, Computer Science department, and student and faculty links for six courses in the isolated workspace. Each course has weekly attendance sessions, marks, a timetable, assignments, lecture materials, and published examination records. The update preserved existing Auth credentials and used the current document IDs for Mobile Application Development and Software Engineering.
- The Firestore rules emulator suite passed with the isolated workspace boundaries. The live deployment added validation for optional campus and batch fields.
- Expo Go served the SDK 58.0.0 manifest and Android bundle in live Firebase mode on the local Wi-Fi endpoint. Physical-device rendering and fresh sign-ins remain open checks.
- The source ZIP excludes the local Firebase environment, live login passwords, emulator data, and build output.

