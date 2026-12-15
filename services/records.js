import {
  collection, deleteDoc, doc, getCountFromServer, getDoc, getDocs, limit, onSnapshot, orderBy, query, runTransaction,
  serverTimestamp, setDoc, where, writeBatch,
} from 'firebase/firestore';
import { auth, db, scopedPath } from './firebase';
import { dateRange, examConflicts, validDay, validTime } from '../utils/academic.mjs';

export const ref = (path) => doc(db, scopedPath(path));
const rows = (snapshot) => snapshot.docs.map((entry) => ({ ...entry.data(), id: entry.id }));
const bounded = (path, filters = [], cap = 100) =>
  query(collection(db, scopedPath(path)), ...filters.map(([field, operator, value]) => where(field, operator, value)), limit(cap));
export const readList = async (path, filters = [], cap = 100) => rows(await getDocs(bounded(path, filters, cap)));
export async function countRecords(path, filters = []) {
  const scoped = query(collection(db, scopedPath(path)), ...filters.map(([field, operator, value]) => where(field, operator, value)));
  return (await getCountFromServer(scoped)).data().count;
}
export async function readRecord(path) {
  const snapshot = await getDoc(ref(path));
  return snapshot.exists() ? { ...snapshot.data(), id: snapshot.id } : null;
}
export const watchList = (path, filters, onData, onError, cap = 40) =>
  onSnapshot(query(collection(db, scopedPath(path)), ...filters.map(([field, operator, value]) => where(field, operator, value)),
    orderBy('at','desc'), limit(cap)), (snapshot) => onData(rows(snapshot)), onError);
export const newId = (path) => doc(collection(db, scopedPath(path))).id;
export const put = (path, data) => setDoc(ref(path), data);
export const drop = (path) => deleteDoc(ref(path));

export function audit(batch, action, target) {
  batch.set(ref('audit/' + newId('audit')), {
    actor: auth.currentUser.uid, action, target, at: serverTimestamp(),
  });
}

export async function saveAudited(path, data) {
  const batch = writeBatch(db);
  if (data === null) batch.delete(ref(path));
  else batch.set(ref(path), data);
  audit(batch, data === null ? 'delete' : 'save', path);
  await batch.commit();
}

export async function setMembership(offering, person, role, enabled) {
  const path = 'offerings/' + offering.id + '/members/' + person.id;
  const reverse = 'users/' + person.id + '/memberships/' + offering.id;
  const other = 'offerings/' + offering.id + '/members';
  await runTransaction(db, async (transaction) => {
    const current = await transaction.get(ref('offerings/' + offering.id));
    if (!current.exists()) throw new Error('This class is no longer available.');
    const membership = await transaction.get(ref(path));
    if (role === 'faculty') throw new Error('Change the assigned teacher from the class editor.');
    if (enabled) {
      transaction.set(ref(path), { name: person.name, registration: person.registration, role });
      transaction.set(ref(reverse), { role });
    } else {
      transaction.delete(ref(path));
      transaction.delete(ref(reverse));
    }
    if (membership.exists() !== enabled) {
      const count = current.data().studentCount || 0;
      transaction.update(current.ref, { studentCount: count + (enabled ? 1 : -1) });
    }
    audit(transaction, enabled ? 'enroll' : 'unenroll', other + '/' + person.id);
  });
}

export async function saveOffering(id, data) {
  const path = 'offerings/' + id;
  await runTransaction(db, async (transaction) => {
    const previous = await transaction.get(ref(path));
    const old = previous.data();
    if (old && ['courseId', 'sectionId', 'semesterId', 'departmentId'].some((key) => old[key] !== data[key])) {
      throw new Error('Create a new class to change its course, section, semester or department.');
    }
    if (old?.teacherId && old.teacherId !== data.teacherId) {
      transaction.delete(ref('users/' + old.teacherId + '/memberships/' + id));
    }
    transaction.set(ref('users/' + data.teacherId + '/memberships/' + id), { role: 'faculty' });
    transaction.set(ref(path), { ...data, studentCount: old?.studentCount || 0 });
    audit(transaction, 'class.save', path);
  });
}

export async function userOfferings(profile) {
  if (['admin', 'exam'].includes(profile.role)) return readList('offerings');
  if (!['faculty', 'student'].includes(profile.role)) return [];
  const links = await readList('users/' + profile.id + '/memberships');
  const permitted = links.filter((link) => link.role === profile.role);
  return (await Promise.all(permitted.map((link) => readRecord('offerings/' + link.id)))).filter(Boolean);
}

export const coursePath = (id, collectionName, key) =>
  'offerings/' + id + '/' + collectionName + (key ? '/' + key : '');

export const personPath = (id, uid, collectionName, key) =>
  coursePath(id, 'members', uid) + '/' + collectionName + (key ? '/' + key : '');

export async function saveStudentRecord(profile, path, row) {
  if (profile.role === 'admin') return saveAudited(path, row);
  return put(path, row);
}

export async function aggregateStudents(offering, collectionName) {
  const students = await readList(coursePath(offering, 'members'));
  return Promise.all(students.map(async (student) => ({
    ...student, records: await readList(personPath(offering, student.id, collectionName)),
  })));
}

export async function postNotice(feed, title, body) {
  const path = 'feeds/' + feed + '/items/' + newId('feeds/' + feed + '/items');
  await put(path, { title, body, sender: auth.currentUser.uid, at: serverTimestamp() });
}

export function feeds(profile, offerings) {
  return ['everyone', 'role_' + profile.role,
    ...(profile.role === 'faculty' ? ['department_' + profile.departmentId] : []),
    ...offerings.map(({ id }) => 'class_' + id)];
}

export async function publishExam(id, offering, values, published) {
  const room = values.room.trim();
  if (!validDay(values.day) || !validTime(values.start) || !validTime(values.end) || values.start >= values.end || !room) {
    throw new Error('Enter a valid exam date, time range and room.');
  }
  const paper = {
    ...values, room, offeringId: offering.id, course: offering.title, code: offering.code,
    sectionId: offering.sectionId, section: offering.section, teacherId: offering.teacherId,
    teacher: offering.teacher, departmentId: offering.departmentId, semesterId: offering.semesterId, published,
  };
  const path = 'examRegistry/' + id;
  const previous = await readRecord(path);
  const dates = Array.from(new Set([paper.day, ...(previous ? [previous.day] : [])]));
  const guards = await Promise.all(dates.map((day) => readRecord('examDays/' + day)));
  if (published) {
    const candidates = await readList('examRegistry', [['day', '==', paper.day]], 200);
    if (candidates.length === 200) throw new Error('The exam day exceeds the conflict review limit.');
    const conflicts = examConflicts({ ...paper, id }, candidates.filter((item) => item.published));
    if (conflicts.length) throw new Error('Scheduling conflict with ' + conflicts.map((item) => item.code + ' (' + item.room + ')').join(', ') + '.');
  }
  await runTransaction(db, async (transaction) => {
    const [currentPaper,...current] = await Promise.all([transaction.get(ref(path)),
      ...dates.map((day) => transaction.get(ref('examDays/' + day)))]);
    const latest = currentPaper.data();
    if (Boolean(latest) !== Boolean(previous) || (latest && Object.keys(latest).some((key) => latest[key] !== previous[key]))) {
      throw new Error('This paper changed while you were editing. Refresh and try again.');
    }
    current.forEach((snapshot, index) => {
      if ((snapshot.data()?.revision || 0) !== (guards[index]?.revision || 0)) {
        throw new Error('The date sheet changed while you were editing. Refresh and try again.');
      }
    });
    current.forEach((snapshot) => transaction.set(snapshot.ref, { revision: (snapshot.data()?.revision || 0) + 1 }));
    transaction.set(ref(path), paper);
    if (previous?.published && (!published || previous.offeringId !== offering.id)) {
      transaction.delete(ref(coursePath(previous.offeringId, 'papers', id)));
    }
    if (published) transaction.set(ref(coursePath(offering.id, 'papers', id)), paper);
    const affected = new Set(published ? [offering.id] : []);
    if (previous?.published) affected.add(previous.offeringId);
    affected.forEach((classId) => {
      const noticePath = 'feeds/class_' + classId + '/items';
      const visible = classId === offering.id && published;
      transaction.set(ref(noticePath + '/' + newId(noticePath)), {
        title: visible ? paper.code + ' examination scheduled' : previous.code + ' examination withdrawn',
        body: visible ? [paper.type, paper.day, paper.start + '–' + paper.end, paper.room].join(' · ') : 'Check your current date sheet for updates.',
        at: serverTimestamp(), sender: auth.currentUser.uid,
      });
    });
    audit(transaction, published ? 'exam.publish' : 'exam.draft', path);
  });
}

export async function staffAttendance(uid, departmentId) {
  const [explicit, leave] = await Promise.all([
    readList('users/' + uid + '/teacherAttendance', [], 366),
    readList('leaves', [['facultyId', '==', uid], ['departmentId', '==', departmentId]], 120),
  ]);
  const days = new Map(explicit.map((item) => [item.id, item]));
  for (const request of leave.filter((item) => item.status === 'approved')) {
    let daysOff;
    try { daysOff = dateRange(request.start, request.end); } catch { continue; }
    for (const day of daysOff) days.set(day, { id: day, day, status: 'leave', note: request.type });
  }
  return Array.from(days.values()).sort((a, b) => b.day.localeCompare(a.day));
}
