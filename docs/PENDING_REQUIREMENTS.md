# Pending configuration and limitations

- The Firebase CLI target, default Firestore database, Firestore rules and indexes, private Realtime Database rules, and live Expo launcher have been verified for `cuportal-eb37e`. Both databases rejected the post-deployment anonymous probes.
- Five live portal logins use the isolated demonstration workspace. After the submission, retire demo access and rotate the temporary passwords. The staff demo accounts can be disabled. Preserve the existing project-local student Auth identity and academic records.
- The final Android phone check covers the categorized Marks layout in light and dark themes, Autofill or Remember demo login, and signing back into each portal with the rotated passwords. The project-local student email now uses the existing demo academic ID.
- The real-world project still requires verified email. The previously authorized university student and its records were preserved. Provision a separate verified real-world administrator if the application moves beyond the independent demonstration.
- Live authentication, real verification and recovery email delivery, and physical Android and iOS Expo Go operation require access to the corresponding accounts and devices.
- Expo Go displays its host splash when opening a project. CuPortal supplies its own session-loading view. The configured native splash is used by standalone builds.
- Course and directory list screens currently use bounded reads. Larger deployments will need pagination and cached aggregates. The administrator's performance summary samples up to five classes and five students per class. The exam editor checks up to 200 registry papers per day.
- The lock editor supports up to four non-overlapping active date ranges per record kind, scope and target. Attendance also supports independent semester-week locks on each target.
- Assignment grading is recorded separately from the theory and lab gradebook. Faculty enter the corresponding assessment marks when the assignment counts toward the gradebook.
- There is a file size cap per upload. Cleanup is user-initiated, with failed uploads also cleaned up on a best-effort basis. Requests from a harmful authorized account could still consume Spark quotas.
- Course catalog, section or semester deletion checks references from the administrator UI. Published result cards remain snapshots when grading policies change.
- The exam application checks conflicts and coordinates concurrent publications. The Firestore rules validate access and paper shape. Conflict detection across direct writes by exam staff relies on use of the publishing workflow.
- Top-level resource counts and notifications describe the bounded records loaded by the respective screens. Full event aggregation and escalated access reviews are deployment work.
