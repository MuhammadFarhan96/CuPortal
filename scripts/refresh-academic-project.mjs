import { connectLiveDemo } from './live-demo-api.mjs';
import { academicFixture,catalog,demoId,demoProfile,dept,offeringSuffix,pinnedStudentDetails,sampleCourses,termId } from './live-demo-fixture.mjs';
import { demoIdentities,demoRole,demoUid,demoWorkspacePath } from '../models/demoAccess.mjs';
import { dayKey,examConflicts } from '../utils/academic.mjs';

const [projectFlag,project,mode,extra] = process.argv.slice(2);
if (projectFlag !== '--project' || project !== 'cuportal-eb37e' || extra || !['--preview','--apply'].includes(mode)) {
  throw new Error('Usage: node scripts/refresh-academic-project.mjs --project cuportal-eb37e --preview | --apply');
}
process.env.CUPORTAL_CONFIRM_PROJECT = project;
const api = await connectLiveDemo(demoWorkspacePath);
const text = (document,key) => document.fields?.[key]?.stringValue;
const key = (document) => document.name.split('/').at(-1);
const stripLabel = (value) => value?.replace(/^DEMO\s*·\s*/i,'');
const checked = async (path) => {
  const response = await api.doc(path);
  if (response.status !== 200) throw new Error('The expected isolated document is missing: ' + path);
  return response.data;
};
const updates = [];
function change(document,fields) {
  const pending = Object.fromEntries(Object.entries(fields).filter(([name,value]) => value !== undefined && text(document,name) !== value));
  if (Object.keys(pending).length) updates.push([document,pending]);
}

const studentEmail = demoIdentities.student;
const account = await api.lookUp(studentEmail);
if (!account || account.disabled || demoRole({ email:studentEmail,uid:account.localId },
  JSON.parse(account.customAttributes || '{}')) !== 'student') {
  throw new Error('The existing Auth account does not match the pinned student authorization.');
}
const people = {};
for (const [role,email] of Object.entries(demoIdentities)) {
  const uid = demoUid(role);
  const saved = await checked('users/' + uid);
  if (text(saved,'email') !== email || text(saved,'role') !== role || saved.fields.active?.booleanValue !== true ||
    (['student','faculty','departmentHead'].includes(role) && text(saved,'departmentId') !== dept)) {
    throw new Error('Unexpected isolated academic profile for ' + role + '.');
  }
  const profile = demoProfile(role,email);
  profile.name = role === 'student' ? pinnedStudentDetails.name : stripLabel(text(saved,'name'));
  if (!profile.name) throw new Error('Missing profile name for ' + role + '.');
  change(saved,role === 'student' ? { ...pinnedStudentDetails,
    semester:stripLabel(text(saved,'semester')),
    section:/^DEMO\s*·\s*Section [AB]$/i.test(text(saved,'section')) ? 'Practice group' : undefined,
  } : { name:profile.name });
  people[role] = { uid,profile };
}

const today = dayKey();
const department = await checked('departments/' + dept);
const stored = await checked('semesters/' + termId);
const { semester:term } = catalog(today,text(stored,'start'));
const semester = { ...term,end:text(stored,'end'),weeks:Number(stored.fields.weeks?.integerValue) };
if (!text(stored,'start') || !semester.end || semester.weeks !== 16) throw new Error('Unexpected practice term dates.');
if (/^DEMO\s*·\s*Computing$/i.test(text(department,'name'))) change(department,{ name:'Computer Science' });
if (/^DEMO\s*·\s*Computing semester$/i.test(text(stored,'name'))) change(stored,{ name:semester.name });

const createGroups = [];
const [offerings,courses,papers,history] = await Promise.all([
  api.list('offerings'),api.list('courses'),api.list('examRegistry'),
  api.list('users/' + people.student.uid + '/results'),
]);
const publishedPapers = papers.filter((row) => row.fields.published?.booleanValue === true)
  .map((row) => Object.fromEntries(['day','start','end','teacherId','sectionId','room']
    .map((field) => [field,text(row,field)]).concat([['id',key(row)]])));
const canonIds = new Set(sampleCourses.map(({ key }) => demoId + '-' + key));
const fieldsForResults = (document) => (document.fields.courses?.arrayValue?.values || []).map(({ mapValue }) => {
  const row = mapValue.fields;
  return {
    code:({ 'DEMO-201':'SAMPLE-PF','DEMO-202':'SAMPLE-DB' })[row.code.stringValue] || row.code.stringValue,
    title:row.title.stringValue === 'DEMO · Databases' ? 'Database Systems' : stripLabel(row.title.stringValue),
    credits:Number(row.credits.integerValue ?? row.credits.doubleValue), grade:row.grade.stringValue,
    points:Number(row.points.integerValue ?? row.points.doubleValue), score:Number(row.score.integerValue ?? row.score.doubleValue),
  };
});
for (const result of history.filter((row) => key(row).startsWith(demoId + '-previous-'))) {
  const name = text(result,'semester');
  if (/^DEMO\s*·\s*Semester \d+$/i.test(name)) {
    change(result,{ semester:name.replace(/^DEMO\s*·\s*Semester/i,'Practice semester'),courses:fieldsForResults(result) });
  }
}

for (const course of sampleCourses) {
  const id = demoId + '-' + course.key;
  const root = courses.find((entry) => key(entry) === id);
  const alternate = courses.find((entry) => !canonIds.has(key(entry)) &&
    (text(entry,'code') === course.code || stripLabel(text(entry,'name'))?.toLowerCase() === course.name.toLowerCase()));
  if (alternate) throw new Error('A different catalog ID already represents ' + course.name + '. Review it before creating or renaming a course.');
  const [courseOffering] = offerings.filter((entry) => text(entry,'courseId') === id &&
    text(entry,'semesterId') === termId && text(entry,'teacherId') === people.faculty.uid);
  const targetOffering = id + offeringSuffix(people.faculty.uid);
  if (root && !courseOffering) throw new Error('Review the existing teaching assignment for ' + course.name + '.');
  if (!root && offerings.some((entry) => text(entry,'courseId') === id || key(entry) === targetOffering)) {
    throw new Error('An existing offering has a missing or inconsistent catalog reference for ' + course.name + '.');
  }

  if (!root) {
    const { entries } = catalog(today,semester.start,[course]);
    const courseRecords = [...entries,...academicFixture(people,semester,today,[course])].filter(([path]) =>
      !path.startsWith('departments/') && !path.startsWith('semesters/') && !path.startsWith('leaves/') &&
      !path.includes('/teacherAttendance/') && !path.includes('/results/'));
    for (const [path,fields] of courseRecords.filter(([path]) => path.startsWith('examRegistry/'))) {
      const paper = { ...fields,id:path.split('/').at(-1) };
      if (examConflicts(paper,publishedPapers).length) throw new Error('A sample exam overlaps an existing paper for ' + course.name + '.');
      publishedPapers.push(paper);
    }
    createGroups.push(courseRecords);
    continue;
  }

  if (text(root,'departmentId') !== dept || text(courseOffering,'departmentId') !== dept) {
    throw new Error('Unexpected department reference for ' + course.name + '.');
  }
  const title = ['Software Design','Software Engineering'].includes(stripLabel(text(root,'name'))) && course.key === 'design'
    ? course.name : stripLabel(text(root,'name'));
  const oldCode = text(root,'code');
  const code = course.key === 'mobile' || oldCode?.startsWith('DEMO-') ? course.code : oldCode;
  if (!title || !code) throw new Error('Incomplete catalog fields for ' + course.name + '.');
  change(root,{ name:title,code });
  for (const offering of offerings.filter((entry) => text(entry,'courseId') === id && text(entry,'semesterId') === termId)) {
    const offeringId = key(offering);
    const offeringPath = 'offerings/' + offeringId;
    const section = stripLabel(text(offering,'section'));
    const instructor = stripLabel(text(offering,'teacher'));
    const type = text(offering,'semester');
    if (text(offering,'departmentId') !== dept) throw new Error('Unexpected department on ' + offeringId);
    change(offering,{ title,code,section,teacher:instructor,semester:/^DEMO/.test(type) ? semester.name : undefined });
    const [sectionDoc,member,coursePapers,assignments,materials,timetable,notice] = await Promise.all([
      checked('sections/' + text(offering,'sectionId')),api.doc(offeringPath + '/members/' + people.student.uid),
      api.list(offeringPath + '/papers'),api.list(offeringPath + '/assignments'),api.list(offeringPath + '/materials'),
      api.list(offeringPath + '/timetable'),api.doc('feeds/class_' + offeringId + '/items/welcome'),
    ]);
    if (text(sectionDoc,'departmentId') !== dept) throw new Error('Unexpected section department on ' + offeringId);
    if (!updates.some(([entry]) => entry.name === sectionDoc.name)) change(sectionDoc,{ name:stripLabel(text(sectionDoc,'name')) });
    if (member.status === 200) {
      if (text(member.data,'role') !== 'student') throw new Error('Unexpected roster role on ' + offeringId);
      change(member.data,{ name:pinnedStudentDetails.name,registration:pinnedStudentDetails.registration });
    } else if (offering === courseOffering) {
      throw new Error('Review the existing enrollment for ' + course.name + '.');
    }
    for (const paper of [...coursePapers,...papers.filter((entry) => text(entry,'offeringId') === offeringId)]) {
      change(paper,{ course:title,code,section,teacher:instructor,room:stripLabel(text(paper,'room')) });
    }
    for (const row of [...assignments,...materials]) {
      const description = text(row,'description');
      change(row,{ title:stripLabel(text(row,'title')),
        description:description === 'Fictional CuPortal demonstration' ? course.topic + '. Sample project coursework.' : undefined });
    }
    for (const row of timetable) change(row,{ room:stripLabel(text(row,'room')) });
    if (notice.status === 200 && text(notice.data,'title') === 'DEMO · Class notice') {
      change(notice.data,{ title:'Class notice',body:'Review the sample coursework and date sheet for this practice class.' });
    }
    const teacherId = text(offering,'teacherId');
    if (teacherId === people.faculty.uid) {
      const attendance = await api.list('users/' + teacherId + '/teachingAttendance');
      for (const row of attendance.filter((entry) => text(entry,'offeringId') === offeringId)) change(row,{ course:code,section });
    }
  }
}

const pendingCount = createGroups.reduce((total,rows) => total + rows.length,0);
console.log(updates.length + ' metadata updates and ' + pendingCount + ' sample records prepared in the isolated workspace.');
if (mode === '--apply') {
  await api.migrate(updates,[]);
  for (const records of createGroups) await api.migrate([],records);
  console.log('Applied the scoped Firestore refresh. Existing Auth and Realtime Database settings were preserved.');
}
