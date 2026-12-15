import { deleteApp, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getDatabase } from 'firebase-admin/database';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import { assessmentItems } from '../models/portal.mjs';
import { campusWeekday, dayKey } from '../utils/academic.mjs';

const projectId = 'demo-cuportal';
for (const [variable,port] of [['FIREBASE_AUTH_EMULATOR_HOST',9099],['FIRESTORE_EMULATOR_HOST',8080],['FIREBASE_DATABASE_EMULATOR_HOST',9000]]) {
  process.env[variable] ||= '127.0.0.1:' + port;
  if (!/^(localhost|127[.]0[.]0[.]1):[0-9]+$/.test(process.env[variable])) {
    throw new Error('Demo seeding requires a loopback emulator for ' + variable);
  }
}
const app = initializeApp({ projectId,databaseURL:'http://' + process.env.FIREBASE_DATABASE_EMULATOR_HOST + '?ns=demo-cuportal-default-rtdb' });
const auth = getAuth(app);
const db = getFirestore(app);
const rtdb = getDatabase(app);
const password = 'CuPortal-Demo-58!';
const users = [
  ['demo-admin','admin@example.test','admin','Demo Administrator',''],
  ['demo-exam','exam@example.test','exam','Demo Exam Officer',''],
  ['demo-head','head@example.test','departmentHead','Demo Department Head','computing'],
  ['demo-faculty','faculty@example.test','faculty','Demo Samira Ahmad','computing'],
  ['demo-faculty-2','faculty2@example.test','faculty','Demo Usman Karim','computing'],
  ['demo-student','demo1@cuiatk.edu.pk','student','Demo Areeba Ali','computing'],
  ['demo-student-2','demo2@cuiatk.edu.pk','student','Demo Hamza Tariq','computing'],
];
try {
  const batch = db.batch();
  const set = (path,data) => batch.set(db.doc(path),data);
  for (const [uid,email,role,name,departmentId] of users) {
    const identity = { email,password,displayName:name,emailVerified:true,disabled:false };
    try { await auth.createUser({ uid,...identity }); } catch (error) {
      if (error.code !== 'auth/uid-already-exists') throw error;
      await auth.updateUser(uid,identity);
    }
    if (role === 'admin') await auth.setCustomUserClaims(uid,{ campusAdmin:true });
    set('users/' + uid,{ email,name,role,departmentId,active:true,registration:role === 'student' ? 'DEMO-' + uid.slice(-2).toUpperCase() : '',
      program:role === 'student' ? 'BS Computer Science' : '',semester:role === 'student' ? 'Semester 4' : '',section:role === 'student' ? 'A' : '' });
  }
  const now = new Date();
  const today = dayKey(now);
  const weekOne = new Date(now);
  weekOne.setUTCDate(weekOne.getUTCDate() - 7);
  const semesterStart = dayKey(weekOne);
  const semesterEnd = new Date(weekOne);
  semesterEnd.setUTCDate(semesterEnd.getUTCDate() + 111);
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const nextWeek = new Date(now);
  nextWeek.setDate(nextWeek.getDate() + 7);
  set('departments/computing',{ name:'Demo Computing',code:'DCS' });
  set('departments/design',{ name:'Demo Design',code:'DDS' });
  set('semesters/current',{ name:'Demo current semester',start:semesterStart,end:dayKey(semesterEnd),weeks:16 });
  set('sections/section-a',{ name:'Section A',departmentId:'computing',semesterId:'current' });
  set('sections/section-b',{ name:'Section B',departmentId:'computing',semesterId:'current' });
  const catalog = [
    { id:'mobile',name:'Mobile Application Development',code:'DEMO-301',credits:4,lab:true,section:'a',teacher:users[3] },
    { id:'software',name:'Software Design',code:'DEMO-302',credits:3,lab:false,section:'b',teacher:users[4] },
  ];
  for (const [index,course] of catalog.entries()) {
    const { id,name,code,credits,lab,section,teacher } = course;
    const classPath = 'offerings/' + id;
    const offering = { title:name,code,courseId:id,sectionId:'section-' + section,section:'Section ' + section.toUpperCase(),
      semesterId:'current',semester:'Demo current semester',departmentId:'computing',teacherId:teacher[0],teacher:teacher[3],credits,lab,studentCount:2 };
    set('courses/' + id,{ name,code,credits,lab,departmentId:'computing' });
    set(classPath,offering);
    set('users/' + teacher[0] + '/memberships/' + id,{ role:'faculty' });
    set('users/' + teacher[0] + '/teacherAttendance/' + today,{ status:index ? 'absent' : 'present',day:today,note:'Fictional demonstration' });
    set('users/' + teacher[0] + '/teacherAttendance/' + semesterStart,{ status:'present',day:semesterStart,note:'Demo Week 1' });
    const firstLecture = semesterStart + '_theory';
    const secondLecture = today + '_theory_2';
    set(classPath + '/attendanceSessions/' + firstLecture,{ day:semesterStart,part:'theory',slot:1,state:'conducted' });
    set(classPath + '/attendanceSessions/' + secondLecture,{ day:today,part:'theory',slot:2,state:'conducted' });
    set(classPath + '/attendanceSessions/' + dayKey(nextWeek) + '_theory',{ day:dayKey(nextWeek),part:'theory',slot:1,state:'scheduled' });
    if (lab) set(classPath + '/attendanceSessions/' + semesterStart + '_lab',{ day:semesterStart,part:'lab',slot:1,state:'cancelled' });
    for (const [sessionId,day,slot] of [[firstLecture,semesterStart,1],[secondLecture,today,2]]) {
      set('users/' + teacher[0] + '/teachingAttendance/' + id + '_' + sessionId,{
        offeringId:id,sessionId,day,part:'theory',slot,semesterId:'current',course:code,
        section:offering.section,status:'present',note:'Fictional teaching attendance',
      });
    }
    for (const [uid,,role,student] of users.slice(5)) {
      const member = classPath + '/members/' + uid;
      set(member,{ name:student,registration:'DEMO-' + uid.slice(-2).toUpperCase(),role });
      set('users/' + uid + '/memberships/' + id,{ role });
      set(member + '/attendance/' + today + '_theory',{ day:today,part:'theory',status:index ? 'absent' : 'present' });
      set(member + '/attendance/' + firstLecture,{ day:semesterStart,part:'theory',slot:1,status:'present' });
      set(member + '/attendance/' + secondLecture,{ day:today,part:'theory',slot:2,status:index ? 'leave' : 'absent' });
      if (lab) set(member + '/attendance/' + today + '_lab',{ day:today,part:'lab',status:'present' });
      set(member + '/marks/quiz1',{ day:today,obtained:8,maximum:10 });
      if (lab) set(member + '/marks/labAssignment1',{ day:today,obtained:16,maximum:20 });
      set('users/' + uid + '/results/previous',{ semester:'Demo previous semester',published:true,courses:[
        { code:'DEMO-201',title:'Programming Fundamentals',credits:3,grade:'A',points:4,score:86 },
        { code:'DEMO-203',title:'Introduction to Databases',credits:4,grade:'B',points:3,score:76 },
      ]});
    }
    for (const assessment of assessmentItems.filter((entry) => !entry.lab || lab)) {
      set(classPath + '/assessments/' + assessment.id,{ day:today,maximum:assessment.lab ? 20 : 10 });
    }
    set(classPath + '/assignments/starter',{ title:'Demo coursework',description:'Fictional assignment for local testing.',
      maximum:20,due:Timestamp.fromDate(nextWeek),fileId:'' });
    set(classPath + '/timetable/today',{ weekday:campusWeekday(now),start:index ? '13:00' : '10:00',end:index ? '14:00' : '11:00',room:'Demo room ' + (index + 1),part:'theory' });
    const paper = { offeringId:id,course:name,code,section:offering.section,sectionId:offering.sectionId,teacherId:teacher[0],
      teacher:teacher[3],departmentId:'computing',semesterId:'current',published:true,type:'midterm',day:dayKey(tomorrow),
      start:index ? '13:00' : '10:00',end:index ? '14:00' : '11:00',room:'Demo room ' + (index + 1) };
    set('examRegistry/' + id,paper);
    set(classPath + '/papers/' + id,paper);
    const final = { ...paper, type:'final', day:dayKey(nextWeek) };
    set('examRegistry/' + id + '-final',final);
    set(classPath + '/papers/' + id + '-final',final);
  }
  set('examDays/' + dayKey(tomorrow),{ revision:2 });
  set('examDays/' + dayKey(nextWeek),{ revision:2 });
  set('leaves/example',{ facultyId:'demo-faculty',facultyName:users[3][3],departmentId:'computing',type:'Personal',
    start:today,end:today,days:[today],reason:'Fictional leave request for role testing.',fileId:'',status:'pending',remarks:'',at:Timestamp.now() });
  set('feeds/everyone/items/demo',{ title:'CuPortal demo workspace',body:'Every account and academic record here is fictional.',sender:'demo-admin',at:Timestamp.now() });
  set('policies/default',{ attendance:75,weights:{ theory:{ quiz:10,assignment:15,midterm:25,final:50 },
    lab:{ quiz:5,assignment:10,midterm:20,final:35,labAssignment:10,labMidterm:10,labFinal:10 } },
  grades:[{ minimum:85,label:'A',points:4 },{ minimum:70,label:'B',points:3 },{ minimum:60,label:'C',points:2 },{ minimum:0,label:'F',points:0 }] });
  await batch.commit();
  await rtdb.ref('campusAccess').update(Object.fromEntries(users.map(([uid,email]) => [uid,email])));
  await rtdb.ref('campus/announcements/demo').set({ title:'Demo campus announcement',body:'Fictional notice for the MAD lab.',at:Date.now() });
  console.log('Seeded fictional emulator data for ' + projectId + '.');
  for (const [,email,role] of users) console.log(role + ' · ' + email);
  console.log('Emulator password · ' + password);
} finally {
  rtdb.goOffline();
  await deleteApp(app);
}
