# Viva preparation

| Question | Answer outline |
| --- | --- |
| Why have both an Auth identity and a Firestore profile? | Auth proves who is signing in. The profile controls whether the identity may read academic records, and which role and scope apply. |
| What happens when someone chooses Administrator on Welcome? | Navigation requests that portal. Firestore checks approved role, verified email and active status on each protected operation. |
| How does an admin add a teacher without signing out? | The app creates the new Auth identity in a secondary, in-memory Firebase app. The primary app commits the authorized Firestore record. |
| Why use two enrollment links? | One supports roster checks and rules. The other efficiently lists each student's classes. The enrollment transaction writes both and updates the count. |
| What blocks a faculty member from editing a locked mark directly? | Firestore compares the mark's canonical date against active marks locks for class, course and section before permitting update or deletion. |
| How are course files reconstructed? | Read the metadata and fixed chunk IDs, check the sizes, reconstruct bytes, hash with SHA-256 and share through the device API. |
| How are examination conflicts found? | Overlapping windows on the same day conflict when room, section or teacher matches. End-to-start adjacency is allowed. A day revision detects competing app saves. |
| Why does approved leave only need one source record? | Attendance history projects the approved range from the decision. Each date appears as leave without a separate write that could fail. |
| How are GPA and CGPA calculated? | Multiply each grade-point value by its credits, sum the products and divide by total credits. Published grades are snapshot values. |
| What is stored in Realtime Database? | Campus announcements and a private UID-to-email allowlist. Verified allowlisted identities can read. Posting requires an administrator claim. |
| How can two attendance date ranges coexist? | Each scope has four independent slots per record kind. Firestore denies overlapping active slots and checks every active slot as well as attendance week locks. |
| How does routing work? | A native stack contains the portal drawer. The drawer opens the bottom tabs, and shared stack screens receive role or class route parameters. |
| How were rules exercised? | Local emulator tests use distinct principals. They check both permitted requests and direct requests the rules must deny. |
| What should be demonstrated in Expo Go? | Verify an SDK 58 device, sign into each portal, switch appearance, navigate, pick/share a file and check pull-to-refresh and error states. |
