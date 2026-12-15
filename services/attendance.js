import { runTransaction } from 'firebase/firestore';
import { db } from './firebase';
import { audit, coursePath, personPath, put, readList, readRecord, ref, saveAudited, staffAttendance } from './records';
import { dayKey, numberValue, validDay } from '../utils/academic.mjs';
import { attendanceHistory, lectureId, MAX_DAILY_LECTURES } from '../utils/attendance.mjs';
import { emptyDateRange, isDateRangeLocked, lockRangeSlots, overlappingDateRange, savedDateRanges } from '../utils/academicLocks.mjs';

const attendanceCap = 2500;
export const semesterFor = (offering) => readRecord('semesters/' + offering.semesterId);
export const lecturePath = (offering, id) => coursePath(offering.id, 'attendanceSessions', id);
export const lectureList = (offering) => readList(lecturePath(offering), [], attendanceCap);
export const lectureMarks = (offering, uid, filters = []) =>
  readList(personPath(offering.id, uid, 'attendance'), filters, attendanceCap);

export async function studentAttendance(offering, uid, sessions) {
  const [lessons, marks] = await Promise.all([sessions ?? lectureList(offering), lectureMarks(offering, uid)]);
  return attendanceHistory(lessons, marks);
}

export async function saveLecture(profile, offering, week, part, values) {
  const { day, state } = values;
  const slot = numberValue(values.slot ?? '', 'Lecture number', 1, MAX_DAILY_LECTURES);
  if (!Number.isInteger(slot) || !validDay(day) || day < week.start || day > week.end) {
    throw new Error('Choose a date in the selected week and a whole lecture number.');
  }
  const id = lectureId(day, part, slot);
  if (values.id && id !== values.id) throw new Error('Add a new lecture to change the date or lecture number.');
  const path = lecturePath(offering, id);
  const data = { day, part, slot, state };
  if (values.id) {
    if (profile.role === 'admin') await saveAudited(path, data);
    else await put(path, data);
  } else {
    await runTransaction(db, async (transaction) => {
      const existing = await transaction.get(ref(path));
      if (existing.exists()) throw new Error('This lecture already exists. Select it from the week.');
      transaction.set(existing.ref, data);
      if (profile.role === 'admin') audit(transaction, 'attendance.lecture.create', path);
    });
  }
  return id;
}

export async function saveLectureMark(profile, offering, learner, session, status) {
  const path = personPath(offering.id, learner.id, 'attendance', session.id);
  const row = { day: session.day, part: session.part, slot: session.slot, status };
  return saveMarkForLecture(offering, session, path, row, profile.role === 'admin');
}

export const teacherLecturePath = (uid, offering, session) =>
  'users/' + uid + '/teachingAttendance/' + offering.id + '_' + session.id;

export function saveTeacherLecture(offering, session, { status, note }) {
  return saveMarkForLecture(offering, session, teacherLecturePath(offering.teacherId, offering, session), {
    offeringId: offering.id, sessionId: session.id, day: session.day, part: session.part, slot: session.slot,
    semesterId: offering.semesterId, course: offering.code, section: offering.section, status, note: (note || '').trim(),
  }, true);
}

function saveMarkForLecture(offering, session, path, row, admin) {
  return runTransaction(db, async (transaction) => {
    const latest = await transaction.get(ref(lecturePath(offering,session.id)));
    if (!latest.exists() || latest.data().state === 'cancelled' || session.day > dayKey()) {
      throw new Error('This lecture is unavailable for marking.');
    }
    if (latest.data().state === 'scheduled' && ['present','absent','leave'].includes(row.status)) {
      transaction.update(latest.ref,{ state:'conducted' });
    }
    transaction.set(ref(path),row);
    if (admin) audit(transaction,'attendance.mark',path);
  });
}

export async function weeklyStaffRecords(teacher, semesterId, view) {
  if (view === 'staff') return attendanceHistory([], await staffAttendance(teacher.id, teacher.departmentId));
  const [marks, offerings] = await Promise.all([
    readList('users/' + teacher.id + '/teachingAttendance', [['semesterId', '==', semesterId]], attendanceCap),
    readList('offerings', [['teacherId','==',teacher.id],['departmentId','==',teacher.departmentId],['semesterId','==',semesterId]], 2000),
  ]);
  const lectures = await Promise.all(offerings.map(async (offering) => (await lectureList(offering)).map((row) => ({
    ...row, id: offering.id + '_' + row.id, course: offering.code, section: offering.section,
  }))));
  return attendanceHistory(lectures.flat(), marks);
}

export const weekLockKey = (semesterId, week) => semesterId + ':' + week;

export async function saveAcademicLock(path, dateChange, weekChange) {
  await runTransaction(db, async (transaction) => {
    const current = await transaction.get(ref(path));
    const original = current.data();
    const { kind, scope, target } = dateChange?.target || original ||
      { kind: 'attendance', scope: weekChange?.scope, target: weekChange?.target };
    const ranges = { ...original?.ranges };
    const weeks = { ...original?.weeks };
    let first = original ? { start: original.start, end: original.end, active: original.active } : emptyDateRange;
    if (weekChange) {
      const key = weekLockKey(weekChange.semesterId, weekChange.week);
      if (weekChange.active) weeks[key] = true;
      else delete weeks[key];
    }
    if (dateChange) {
      const { slot, range, replace } = dateChange;
      if (!lockRangeSlots.includes(slot)) throw new Error('Choose a date range slot.');
      if (range && !replace && savedDateRanges(original).some((entry) => entry.slot === slot)) {
        throw new Error('This slot already has a range. Edit it or choose an unused slot.');
      }
      const overlap = overlappingDateRange(original,slot,range);
      if (overlap) throw new Error('The selected dates already overlap active range ' + overlap.slot + '.');
      if (slot === '1') first = range || emptyDateRange;
      else if (range) ranges[slot] = range;
      else delete ranges[slot];
    }
    if (first.start === emptyDateRange.start && !Object.keys(ranges).length && !Object.keys(weeks).length) {
      if (!original) return;
      transaction.delete(current.ref);
      audit(transaction, 'academic.lock.remove', path);
      return;
    }
    transaction.set(current.ref, { kind, scope, target, ...first, weeks, ranges });
    audit(transaction, weekChange ? (weekChange.active ? 'attendance.week.lock' : 'attendance.week.unlock')
      : 'academic.date.lock.change', path);
  });
}

export async function readOfferingLocks(offering) {
  const keys = ['class_' + offering.id, 'course_' + offering.courseId, 'section_' + offering.sectionId];
  return (await Promise.all(keys.map((key) => readRecord('locks/attendance_' + key)))).filter(Boolean);
}

export function lectureLocked(locks, semesterId, week, day) {
  return locks.some((row) => row.weeks?.[weekLockKey(semesterId, week)] ||
    isDateRangeLocked(row,day));
}
