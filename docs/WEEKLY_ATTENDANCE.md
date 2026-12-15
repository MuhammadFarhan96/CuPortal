# Weekly attendance

## Set up the semester

In Administrator → Academic catalog → Semesters, enter the first teaching date and teaching duration. Week 1 starts on that date and each subsequent week starts seven days later. The default is 16 weeks and the supported range is 1–32. Dates use Pakistan time. The administrative end date is kept in the catalog, while the start and teaching duration define the attendance calendar.

## Record lectures and attendance

1. Go to Academic records → Attendance and choose the course and section.
2. Select a teaching week and, for a course with practicals, choose Theory or Lab.
3. Add a lecture with its actual date and its lecture number for that date and class type. Two theory lectures on the same day can use lecture numbers 1 and 2. Lab numbering is separate.
4. Select the lecture and open a student to mark Present, Absent, Leave, Cancelled or Not Marked. The first Present, Absent or Leave mark promotes a scheduled lecture to Conducted in the same transaction. You can also set a past lecture to Conducted explicitly. Cancelling the whole lecture changes its display for everyone and preserves previous marks for reopening.
5. Administrators can record the assigned teacher's attendance in the same lecture. Use Teacher attendance → Staff days for daily staff timekeeping. Approved leave continues to appear under Staff days.

## Review weekly attendance

Students can expand each week and review actual lecture dates, separate theory and lab marks, and semester counts. Teachers and department heads can switch between weekly staff days and teaching lectures. A future lecture or a missing mark displays **Not Marked**. Eligible percentage is Present ÷ (Present + Absent). Leave, cancelled lectures and unmarked rows are excluded from the denominator. A conducted session still appears in the conducted total when a person's mark is pending. The low-attendance warning uses the threshold in the grading policy.

Previously stored date-based student attendance appears as the first lecture for its date and type. Adding that lecture reuses the same mark ID so the next edit preserves one record per student and lecture. Student records outside the configured teaching calendar remain visible under **Attendance outside teaching weeks**.

## Lock a week or date range

In Administrator → Academic locks, choose **Teaching week** for one or more teaching weeks or **Date range** for an inclusive date range. The target may be a specific teaching class, a course, or a section. Weekly locks are semester-specific. Unlocking one week leaves other weekly and date-range locks in force. Administrators can correct records under lock, while Firestore rejects locked faculty writes, including direct requests and deletions.

Choose an unused date range slot to lock an additional span. Each target supports four independent slots for each record kind. Active ranges for the same target cannot overlap and a range ending on a date includes that date. Selecting an existing range lets you unlock it independently of the other slots and teaching weeks.

Deploy the updated Firestore rules and indexes before using these workflows with a live Firebase project. Firestore uses the projected lecture state to validate a new mark in the same atomic write. [Firebase rules reference](https://firebase.google.com/docs/reference/rules/rules.firestore)
