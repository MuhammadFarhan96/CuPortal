import { createHash } from 'node:crypto';
import { demoIdentities } from '../models/demoAccess.mjs';
import { assessmentItems } from '../models/portal.mjs';
import { campusWeekday,dayKey } from '../utils/academic.mjs';
import { lectureId,teachingWeeks } from '../utils/attendance.mjs';

export const demoId = 'demo-live-v1';
export const dept = demoId + '-computing';
export const termId = demoId + '-term';
const termName = 'Computing practice semester';
const tag = 'Sample data for the CuPortal academic project';
const day = (date,delta) => new Date(Date.parse(date + 'T12:00:00Z') + delta * 86400000);
const at = (date,delta) => dayKey(day(date,delta));
const names = {
  admin:'Portal Administrator', exam:'Examination Officer', departmentHead:'Computing Department Head',
  faculty:'Computing Instructor', student:'Computing Student',
};
export const pinnedStudentDetails = {
  name:'Farhan',registration:'FA24-BCS-018',program:'BS Computer Science',campus:'COMSATS Attock Campus',batch:'Fall 2024',
};
export const sampleCourses = [
  { key:'mobile', name:'Mobile Application Development',code:'CSC303',credits:4,lab:true,topic:'Design and validate a mobile navigation flow' },
  { key:'design', name:'Software Engineering',code:'SAMPLE-SE',credits:3,lab:false,topic:'Model requirements for a course registration system' },
  { key:'web', name:'Web Technologies',code:'SAMPLE-WEB',credits:4,lab:true,topic:'Build and test an accessible course catalog page' },
  { key:'database', name:'Database Systems',code:'SAMPLE-DB',credits:4,lab:true,topic:'Normalize a student enrollment schema' },
  { key:'ai', name:'Artificial Intelligence',code:'SAMPLE-AI',credits:3,lab:false,topic:'Compare two search strategies on a campus map' },
  { key:'networks', name:'Computer Networks',code:'SAMPLE-NET',credits:3,lab:false,topic:'Plan an IP addressing scheme for a campus network' },
];
const sectionId = (course) => demoId + '-' + course.key + '-section';
const sectionName = (course) => 'Practice group ' + (sampleCourses.indexOf(course) + 1);
export const offeringSuffix = (facultyUid) => '-' + createHash('sha256').update(facultyUid).digest('hex').slice(0,10);

export function catalog(today, existingStart, courses = sampleCourses) {
  const start = existingStart || at(today,-98);
  const semester = { name:termName,start,end:at(start,111),weeks:16 };
  return { semester, entries:[
    ['departments/' + dept,{ name:'Computer Science',code:'CS' }],
    ['semesters/' + termId,semester],
    ...courses.flatMap((course) => [
      ['courses/' + demoId + '-' + course.key,{ name:course.name,code:course.code,credits:course.credits,lab:course.lab,departmentId:dept }],
      ['sections/' + sectionId(course),{ name:sectionName(course),departmentId:dept,semesterId:termId }],
    ]),
  ] };
}

export function demoProfile(role,email) {
  const partOfDept = ['student','faculty','departmentHead'].includes(role);
  return { email,name:names[role],role,active:true,departmentId:partOfDept ? dept : '',
    registration:role === 'student' ? 'PRACTICE-BCS-001' : '',program:role === 'student' ? 'BS Computer Science' : '',
    semester:role === 'student' ? termName : '',section:role === 'student' ? 'Practice group' : '',
    ...(role === 'student' && email === demoIdentities.student ? pinnedStudentDetails : {}) };
}

export function academicFixture(people,semester,today,courses = sampleCourses) {
  const rows = new Map();
  const add = (path,value) => { if (rows.has(path)) throw new Error('Repeated demo record: ' + path); rows.set(path,value); };
  const staff = people.faculty || { uid:demoId + '-fictional-faculty',profile:{ ...demoProfile('faculty','fixture@example.invalid'),active:false } };
  const student = people.student;
  const weeks = teachingWeeks(semester);
  if (!people.faculty) add('users/' + staff.uid,staff.profile);
  const now = new Date();
  const instructor = staff.profile.name;
  const suffix = people.faculty ? offeringSuffix(staff.uid) : '';
  const publish = (path,paper) => { add('examRegistry/' + path,paper); add('offerings/' + paper.offeringId + '/papers/' + path,paper); };
  const makeFile = (id, scope, scopeId, anchor, owner, name, body) => {
    const payload = Buffer.from(body);
    add('files/' + id,{ owner,scope,scopeId,anchor,name,mime:'text/plain',size:payload.length,count:1,
      sha256:createHash('sha256').update(payload).digest('hex'),status:'ready',createdAt:now });
    add('files/' + id + '/chunks/00',{ index:0,data:payload.toString('base64') });
    return id;
  };

  for (const course of courses) {
    const index = sampleCourses.indexOf(course);
    const theoryOffset = index % 5;
    const theoryStart = index === 5 ? '14:00' : '09:00';
    const theoryEnd = index === 5 ? '15:00' : '10:00';
    const labOffset = (theoryOffset + 2) % 5;
    const courseId = demoId + '-' + course.key;
    const offeringId = courseId + suffix;
    const root = 'offerings/' + offeringId;
    const section = sectionName(course);
    const offering = { title:course.name,code:course.code,courseId,sectionId:sectionId(course),section,
      semesterId:termId,semester:termName,departmentId:dept,teacherId:staff.uid,teacher:instructor,
      lab:course.lab,credits:course.credits,studentCount:student ? 1 : 0 };
    add(root,offering);
    add('users/' + staff.uid + '/memberships/' + offeringId,{ role:'faculty' });
    const member = student && root + '/members/' + student.uid;
    if (student) {
      add(member,{ name:student.profile.name,registration:student.profile.registration,role:'student' });
      add('users/' + student.uid + '/memberships/' + offeringId,{ role:'student' });
    }
    for (const week of weeks) {
      for (const [part,offset] of (course.lab ? [['theory',theoryOffset],['lab',labOffset]] : [['theory',theoryOffset]])) {
        const date = at(week.start,offset);
        const id = lectureId(date,part,1);
        const cancelled = week.number === 5 && part === 'lab';
        const state = cancelled ? 'cancelled' : date <= today ? 'conducted' : 'scheduled';
        add(root + '/attendanceSessions/' + id,{ day:date,part,slot:1,state });
        if (state !== 'conducted') continue;
        const teacherStatus = week.number === 9 && part === 'theory' ? 'leave' : 'present';
        add('users/' + staff.uid + '/teachingAttendance/' + offeringId + '_' + id,{ offeringId,sessionId:id,day:date,
          part,slot:1,semesterId:termId,course:course.code,section,status:teacherStatus,note:tag });
        if (member) add(member + '/attendance/' + id,{ day:date,part,slot:1,
          status:(week.number + index) % 6 === 0 ? 'absent' : week.number === 9 ? 'leave' : 'present' });
      }
    }
    for (const [number,item] of assessmentItems.filter((entry) => !entry.lab || course.lab).entries()) {
      const maximum = item.group === 'final' ? 50 : item.group === 'midterm' || item.lab ? 25 : 10;
      const week = item.id.toLowerCase().includes('final') ? 14 : item.id.toLowerCase().includes('midterm') ? 7 : 1 + number % 11;
      const date = weeks[week - 1].start;
      add(root + '/assessments/' + item.id,{ day:date,maximum });
      if (member) add(member + '/marks/' + item.id,{ day:date,maximum,obtained:Math.round(maximum * (0.72 + (number % 4) * 0.06)) });
    }
    add(root + '/timetable/demo-theory',{ weekday:campusWeekday(day(semester.start,theoryOffset)),start:theoryStart,end:theoryEnd,room:'Classroom ' + (index + 1),part:'theory' });
    if (course.lab) add(root + '/timetable/demo-lab',{ weekday:campusWeekday(day(semester.start,labOffset)),start:'11:00',end:'13:00',room:'Computing lab',part:'lab' });
    const paper = { offeringId,course:course.name,code:course.code,sectionId:offering.sectionId,section,teacherId:staff.uid,
      teacher:instructor,departmentId:dept,semesterId:termId,published:true,start:String(index + 9).padStart(2,'0') + ':00',
      end:(index + 10) + ':00',room:'Exam room ' + (index + 1) };
    publish(offeringId + '-midterm',{ ...paper,type:'midterm',day:at(weeks[7].start,index < 2 ? 0 : 1) });
    publish(offeringId + '-final',{ ...paper,type:'final',day:index < 2 ? weeks[15].end : at(weeks[15].start,1) });
    for (let number = 1; number <= 4; number += 1) {
      const key = 'demo-assignment-' + number;
      const fileId = makeFile(offeringId + '-' + key,'assignment',offeringId,key,staff.uid,'demo-brief-' + number + '.txt',
        tag + '\n\n' + course.topic + '\n\nExplain your approach and include an example.\n');
      const due = day(today,7 + number);
      add(root + '/assignments/' + key,{ title:'Practice assignment ' + number,description:course.topic + '. ' + tag + '.',maximum:20,due,fileId });
      if (student && number === 1) {
        const solution = makeFile(offeringId + '-practice-solution','submission',offeringId,key,student.uid,
          'demo-solution.txt',tag + '\nSample student submission.\n');
        add(root + '/assignments/' + key + '/submissions/' + student.uid,{ fileId:solution,submittedAt:now,grade:17,feedback:'Clear and complete.' });
      }
    }
    const material = makeFile(offeringId + '-notes','lecture',offeringId,'demo-notes',staff.uid,'demo-lecture-notes.txt',
      tag + '\n\n' + course.name + '\nReview practical examples before the lab.\n');
    add(root + '/materials/demo-notes',{ title:course.name + ' lecture notes',description:tag,fileId:material });
    add('feeds/class_' + offeringId + '/items/welcome',{ title:'Class notice',body:tag + '. Review the date sheet and coursework.',
      sender:people.admin?.uid || staff.uid,at:now });
  }
  for (const week of weeks.filter(({ start }) => start <= today)) {
    add('users/' + staff.uid + '/teacherAttendance/' + week.start,{ day:week.start,
      status:week.number === 9 ? 'leave' : week.number === 6 ? 'absent' : 'present',note:tag });
  }
  for (const [key,status,date] of [['approved','approved',weeks[8].start],['pending','pending',at(today,2)],['rejected','rejected',weeks[9].start]]) {
    add('leaves/' + demoId + suffix + '-' + key,{ facultyId:staff.uid,facultyName:instructor,departmentId:dept,
      type:'Personal',start:date,end:date,days:[date],reason:tag,fileId:'',status,
      remarks:status === 'pending' ? '' : 'Sample decision: ' + status,at:now,
      ...(status === 'pending' ? {} : { reviewer:people.departmentHead?.uid || demoId + '-fixture-reviewer',reviewedAt:now }) });
  }
  if (student) {
    for (const number of [2,3]) {
      add('users/' + student.uid + '/results/' + demoId + '-previous-' + number,{ semester:'Practice semester ' + number,
        published:true,courses:[
          { code:'SAMPLE-PF',title:'Programming Fundamentals',credits:3,grade:'A',points:4,score:87 },
          { code:'SAMPLE-DB',title:'Database Systems',credits:4,grade:'B',points:3,score:76 + number },
        ] });
    }
  }
  return Array.from(rows);
}
