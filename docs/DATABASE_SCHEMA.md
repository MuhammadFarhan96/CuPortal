# Database schema

| Firestore path | Purpose |
| --- | --- |
| `users/{uid}` | Role, active status, email, display name and role-specific academic profile. Student campus and batch are optional fields. |
| `users/{uid}/memberships/{class}` | Reverse lookup for student enrollments and faculty teaching assignments |
| `users/{uid}/teacherAttendance/{date}` | Explicit date-wise staff attendance |
| `users/{uid}/teachingAttendance/{class_session}` | Private teacher lecture mark keyed by teaching class and session |
| `users/{uid}/results/{term}` | Published or draft result snapshots with course credits, scores and grade points |
| `users/{uid}/readNotices/{id}` and `settings/preferences` | Private notification receipts and appearance preference |
| `departments`, `semesters`, `courses`, `sections` | Administrator-maintained catalog. Semesters provide the first teaching date and optional duration in weeks. |
| `offerings/{class}` | Course, department, term, section, assigned teacher and enrollment count |
| `offerings/{class}/members/{student}` | Enrollment and minimum roster identity |
| `.../attendanceSessions/{date_part[_slot]}` | Shared dated lecture, class type, same-day slot and scheduled, conducted or cancelled state |
| `.../members/{student}/attendance/{date_part[_slot]}` | Private theory or lab mark. Slot 1 keeps the legacy date-and-part key. |
| `.../members/{student}/marks/{assessment}` | Score, maximum and assessment date |
| `.../assessments/{assessment}` | Assessment type derived from ID, assessment date and maximum |
| `.../assignments/{task}/submissions/{student}` | Private solution, timestamp, grade and feedback |
| `.../assignments/{task}` and `.../materials/{entry}` | Coursework instructions, course attachments and optional assignment deadlines |
| `.../timetable/{slot}` | Recurring weekday, time, room and theory or lab type |
| `examRegistry/{paper}`, `examDays/{date}`, `.../papers/{paper}` | Exam staff registry, publication revision guard and relevant class copy |
| `leaves/{request}` | Applicant, department, range, reason, attachment and decision |
| `locks/{kind_scope_target}` | Up to four inclusive date ranges and independent attendance week locks keyed by semester and week |
| `policies/default` | Attendance threshold, theory and lab weights, grade bands |
| `feeds/{audience}/items/{notice}` | Global, role, class and department notices |
| `files/{file}/chunks/{index}` | Immutable indexed base64 chunks beneath owner, file scope and SHA-256 metadata |
| `audit/{event}` | Append-only administrative and exam activity trail |

An enrollment transaction maintains the roster record, its reverse link and class count together. The course catalog entry is copied into its teaching section. Existing class records retain their course, section and semester identifiers.

Date keys use `YYYY-MM-DD`. Timetable and exam times use 24-hour Pakistan time. Assignment deadlines are Firestore timestamps. Approved leave is projected into the attendance history from the approved request, which avoids inconsistent attendance and leave copies.

Realtime Database uses `/campus/announcements/{notice}` for campus title, body and timestamp. `/campusAccess/{uid}` stores the approved email for that identity. Only verified allowlisted identities can read the board. Firestore remains the primary academic database.
