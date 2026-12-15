# CuPortal

The live submission demo uses the five fictional accounts listed in the [demo guide](docs/DEMO_GUIDE.md#live-academic-demonstration). The demo workspace is isolated from ordinary verified-email accounts. Start from this workspace with `npm.cmd run start:live -- --lan`.

CuPortal is a React Native mobile academic management project inspired by workflows at COMSATS University Islamabad, Attock Campus. It supports five authorized portals and runs on Expo SDK 58 with Firebase Authentication and Cloud Firestore. Realtime Database hosts an optional private campus announcements board.

| Portal | Main workflows |
| --- | --- |
| Administrator | Accounts, catalog, teaching assignments, enrollments, schedules, attendance, marks, academic locks, policies, results and audits |
| Exam Department | Draft and publish papers, filter date sheets, check conflicts and notify affected classes |
| Department Head | Department faculty attendance and leave decisions |
| Faculty | Roster, attendance, assessments, class reports, coursework, teaching timetable, exams and leave |
| Student | Academic records, coursework submissions, timetable, exams, results, calculators and a project-generated ID |

## Start on Windows

Use Node 22.13+ or 24.3+ on supported release lines, npm and Java 21+ for Firebase emulators. From the VS Code PowerShell terminal:

```powershell
npm.cmd ci
npm.cmd start
```

For live Firebase, run `npm.cmd run start:live -- --clear --lan` after configuring `cuportal-eb37e). To run the fictional accounts use `npm.cmd run start:demo -- --lan` with the emulators. The source ZIP contains the environment template for another workspace. [Firebase setup](docs/FIREBASE_SETUP.md) · [Demo guide](docs/DEMO_GUIDE.md)

## Project handoff

- [Windows and Expo Go setup](docs/SETUP.md)
- [Database schema](docs/DATABASE_SCHEMA.md) and [security model](docs/SECURITY.md)
- [Weekly attendance setup and workflows](docs/WEEKLY_ATTENDANCE.md)
- [Test commands](docs/TESTING.md) and [test evidence](docs/TEST_EVIDENCE.md)
- [Academic proposal](docs/PROPOSAL.md), [lab mapping](docs/LAB_MAPPING.md) and [viva preparation](docs/VIVA.md)
- [Implementation plan](plan.md) and [pending configuration and limits](docs/PENDING_REQUIREMENTS.md)
