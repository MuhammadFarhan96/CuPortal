# CuPortal project proposal

**Course** — Mobile Application Development  
**Institution** — COMSATS University Islamabad, Attock Campus  
**Project** — CuPortal, an independent mobile academic workspace

## Problem and objective

Students and staff need quick mobile access to schedules, attendance, marks, coursework and announcements. The project translates these workflows into a role-based mobile interface. The goal is to demonstrate complete interactions between the administrator who configures a section, the teacher who records marks, the exam staff who schedule papers and the student who reads authorized records.

## Users and scope

The administrator manages account authorization, academic structures, locks, policy and publication of results. Examination staff prepare and publish compatible schedules. Department heads review leave and monitor their own faculty attendance. Faculty manage teaching and coursework. Students follow their enrolled courses, submit work and view their records, exam papers and published results.

## Approach

React Native and Expo SDK 58 support the five mobile experiences, with shared visual components and nested navigation. Firebase Auth identifies users. Firestore stores academic records and applies enrollment, assignment, department and lock checks. Realtime Database supports a campus board for verified accounts that have been authorized. Assignment and lecture attachments use validated academic file types, Firestore chunks and a reconstruction checksum.

## Evaluation

| Criterion | Marks | Demonstration |
| --- | ---: | --- |
| UI and frontend | 10 | Portal picker, navigation, responsive cards, themes, validation, progress and error states |
| Database | 5 | Verified identity, scoped queries, persistent updates, exam publication and rules tests |
| Viva | 5 | Explain architecture, enrollment links, supported file sizes, conflict checks and policy calculations |
| Proposal | 5 | Explain objectives, scope, approach and the acceptance route below |

## Acceptance demonstration

Create a department, course, section and teacher assignment. Enroll a fictional student. Record theory and lab attendance and a quiz score, then lock the score and show the denied faculty write. Publish a relevant exam paper and verify that it appears in the student account. Submit an assignment attachment, grade it, then demonstrate a department head leave decision and its attendance projection. Finish by showing a published result card and distinguishing academic estimates from issued results.

Department-approved grading data is a deployment input. The demo uses a clearly labeled fictional policy.
