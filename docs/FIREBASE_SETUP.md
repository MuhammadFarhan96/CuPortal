# Firebase setup for CuPortal

The registered project is **cuportal-eb37e**. This workspace uses its supplied public Web client settings in the ignored `.env.local` file. The source archive contains `.env.example` and `config/firebaseConfig.js`. If you extract it elsewhere, copy the template and supply the client settings again. The project stays on Spark.

## Confirm services in Firebase Console

1. Open Firebase Console and select **CuPortal**. Verify the project ID is `cuportal-eb37e`.
2. **Authentication** responded successfully, and a deliberately nonexistent account was rejected by the Email/Password endpoint. Email verification is required for normal academic access. The [five fictional demonstration identities](DEMO_GUIDE.md#live-academic-demonstration) use a separate, explicitly scoped exception.
3. **Firestore** now has its first **(default)** Standard, Native mode database in `us-central1`, matching Realtime Database. The academic rules were deployed, and all four composite indexes reported `READY`.
4. **Realtime Database** is configured as `https://cuportal-eb37e-default-rtdb.firebaseio.com`. Its private campus rules are deployed. The post-deployment check returned HTTP 401 for an anonymous request to the campus announcements path. Firestore returned HTTP 403 for an anonymous request to the academic policy path.
5. Start explicit live mode with `npm.cmd run start:live -- --clear --lan`. Start a fictional emulator session separately with `npm.cmd run start:demo` and the emulator host set.

## Verify or redeploy rules

Deployment is complete for this rollout. For a later update, finish Google sign-in in your own terminal and enter any authorization code there. Verify the registered Web app and RTDB instance under the exact project before deploying future changes.

```powershell
npx.cmd firebase login
npx.cmd firebase apps:list WEB --project cuportal-eb37e
npx.cmd firebase database:instances:list --project cuportal-eb37e
npm.cmd run rules:build
npx.cmd firebase deploy --project cuportal-eb37e --only database
npx.cmd firebase firestore:databases:list --project cuportal-eb37e
npx.cmd firebase deploy --project cuportal-eb37e --only firestore:rules,firestore:indexes
npm.cmd run check:live
```

After deployment, the Firebase Auth endpoint should respond and both databases should deny anonymous reads. Wait for composite indexes to finish building before exercising indexed queries. These commands deploy rules and indexes. The separate live demo importer requires explicit owner approval and preserves existing documents.

## Provision the first real-world administrator

1. In [Authentication → Users](https://console.firebase.google.com/project/cuportal-eb37e/authentication/users), choose **Add user**. Enter the administrator's real email and a strong password privately. Public registration cannot create an academic profile or assign admin.
2. On a trusted workstation, configure Google Application Default Credentials with permission to manage Auth and write the academic profile and audit record. When Realtime Database is configured, the trusted identity also needs access to its campus authorization records. A Firebase CLI login and Admin SDK credentials serve different purposes. If you use a service-account credential file, keep it outside this repository and set `GOOGLE_APPLICATION_CREDENTIALS` locally.
3. Run the commands below with that same administrator email. If using a service-account credential file, set `GOOGLE_APPLICATION_CREDENTIALS` to its absolute local path first. The provisioning command does not require the administrator password.

```powershell
$env:CUPORTAL_CONFIRM_PROJECT = 'cuportal-eb37e'
$env:CUPORTAL_DATABASE_URL = 'https://cuportal-eb37e-default-rtdb.firebaseio.com'
npm.cmd run admin:provision -- cuportal-eb37e authorize admin@example.org admin "Portal Administrator"
```

Open the Administrator portal, sign in with the new credentials, use **Resend verification email** if needed, follow the email link, and return to **Check again**. The trusted script controls the admin profile, campus claim and private campus authorization entry.

## Set up role test accounts

Sign in as the verified administrator and use **Workspace → Users and authorization → Add account** for Exam Department, Department Head, Faculty and Student. For students use real, authorized `@cuiatk.edu.pk` addresses and enter registration number, program, department, semester and section. Faculty and department heads need a department. Provide the exact UID when linking an existing Auth identity. Newly created identities must still verify their email. For a class demonstration without live accounts, use the fictional [emulator accounts](DEMO_GUIDE.md).

| Portal | Prepare for live acceptance |
| --- | --- |
| Administrator | Provision the first verified administrator with the trusted script. Use it to create the other test profiles. |
| Exam Department | Choose a controlled mailbox. Verify that it can draft and publish a date sheet after signing in. |
| Department Head | Assign the same test department as the faculty member. Verify leave decisions and department-only attendance access. |
| Faculty | Assign a test course and section once records are approved. Verify weekly theory and lab attendance, marks, and assignments. |
| Student | Use a verified university mailbox and enroll it in the approved test class. Confirm its timetable and academic records stay scoped to that enrollment. |

The emulator fixtures are prepared for all five roles. The owner approved one live fictional academic import. The supplied student address was provisioned. Staff identities require their own authorized email addresses. See the [demo guide](DEMO_GUIDE.md) for the live student's password setup and the separate local test logins.

Admin activation changes academic access and, when RTDB is configured, synchronizes campus access. A trusted operator can also disable the underlying Firebase Auth identity and revoke its refresh tokens:

```powershell
npm.cmd run admin:provision -- cuportal-eb37e disable staff@example.org
npm.cmd run admin:provision -- cuportal-eb37e enable staff@example.org
```

Official references for Console setup, CLI authentication and trusted Admin SDK credentials. [Firebase Authentication](https://firebase.google.com/docs/auth/web/start) · [Realtime Database](https://firebase.google.com/docs/database/web/start) · [Firebase CLI](https://firebase.google.com/docs/cli) · [Admin SDK](https://firebase.google.com/docs/admin/setup)
