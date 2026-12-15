import { before,after,test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { assertFails,assertSucceeds,initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { initializeApp,deleteApp } from 'firebase/app';
import { applyActionCode,confirmPasswordReset,connectAuthEmulator,createUserWithEmailAndPassword,initializeAuth,
  inMemoryPersistence,reload,sendEmailVerification,sendPasswordResetEmail,signInWithEmailAndPassword,signOut } from 'firebase/auth';
import { collection,deleteDoc,doc,getDoc,getDocs,query,serverTimestamp,setDoc,updateDoc,where,writeBatch } from 'firebase/firestore';
import { connectDatabaseEmulator,getDatabase,goOffline,ref,set } from 'firebase/database';
import { dayKey } from '../../utils/academic.mjs';
import { lectureId, teachingWeeks } from '../../utils/attendance.mjs';
import { CHUNK_BYTES, MAX_FILE_BYTES } from '../../utils/chunks.mjs';

const projectId = 'demo-cuportal';
const email = {
  'demo-admin':'admin@example.test','demo-exam':'exam@example.test','demo-head':'head@example.test',
  'demo-faculty':'faculty@example.test','demo-faculty-2':'faculty2@example.test',
  'demo-student':'demo1@cuiatk.edu.pk','demo-student-2':'demo2@cuiatk.edu.pk',
};
const today = dayKey();
const files = '__rule_file';
let env;
let student;
let faculty;
let admin;
let head;
let exam;
const read = (db,path) => getDoc(doc(db,path));
const write = (db,path,data) => setDoc(doc(db,path),data);
const change = (db,path,data) => updateDoc(doc(db,path),data);
const list = (db,path,...filters) => getDocs(query(collection(db,path),...filters));
const as = (id,verified = true,address = email[id]) => env.authenticatedContext(id,{ email:address,email_verified:verified }).firestore();
const marks = 'offerings/mobile/members/demo-student/marks/quiz1';
const attendance = 'offerings/mobile/members/demo-student/attendance/' + today + '_theory';

async function actionCode(address, type) {
  const result = await fetch('http://' + process.env.FIREBASE_AUTH_EMULATOR_HOST + '/emulator/v1/projects/' + projectId + '/oobCodes');
  assert.equal(result.ok,true);
  const { oobCodes } = await result.json();
  const record = oobCodes.find((entry) => entry.email === address && entry.requestType === type);
  assert.ok(record,type + ' code was generated');
  return record.oobCode;
}

async function campusRest(user) {
  const query = new URLSearchParams({ ns:'demo-cuportal-default-rtdb',limitToLast:'30',orderBy:'"$key"' });
  if (user) query.set('auth',await user.getIdToken(true));
  return fetch('http://' + process.env.FIREBASE_DATABASE_EMULATOR_HOST + '/campus/announcements.json?' + query);
}

before(async () => {
  env = await initializeTestEnvironment({ projectId,firestore:{ rules:readFileSync('firestore.rules','utf8') },
    database:{ rules:readFileSync('database.rules.json','utf8') } });
  execFileSync(process.execPath,['scripts/seed.mjs'],{ stdio:'pipe',timeout:35000 });
  student = as('demo-student');
  faculty = as('demo-faculty');
  admin = as('demo-admin');
  head = as('demo-head');
  exam = as('demo-exam');
});

after(async () => { if (env) await env.cleanup(); });

test('emulator account provisioning, email actions and private campus access preserve the administrator session', async () => {
  const apps = ['admin-auth-test','secondary-auth-test'].map((name) => initializeApp({
    projectId,apiKey:'local-emulator-key',databaseURL:'http://127.0.0.1:9000?ns=demo-cuportal-default-rtdb',
  },name));
  try {
    const [main,secondary] = apps.map((app) => {
      const auth = initializeAuth(app,{ persistence:inMemoryPersistence });
      connectAuthEmulator(auth,'http://' + process.env.FIREBASE_AUTH_EMULATOR_HOST,{ disableWarnings:true });
      return auth;
    });
    const original = await signInWithEmailAndPassword(main,email['demo-admin'],'CuPortal-Demo-58!');
    assert.equal(original.user.emailVerified,true);
    const address = 'test-' + Date.now() + '@example.test';
    const created = await createUserWithEmailAndPassword(secondary,address,'Temporary-Test-58!');
    assert.equal(main.currentUser.uid,original.user.uid);
    assert.equal(created.user.emailVerified,false);
    await assertFails(read(as(created.user.uid,false,address),'offerings/mobile'));
    assert.equal((await campusRest()).status,401);
    await sendEmailVerification(created.user);
    await applyActionCode(secondary,await actionCode(address,'VERIFY_EMAIL'));
    await reload(created.user);
    assert.equal(created.user.emailVerified,true);
    assert.equal((await campusRest(created.user)).status,401);
    execFileSync(process.execPath,['scripts/provision.mjs',projectId,'authorize',address,'exam','Test exam account']);
    assert.equal((await assertSucceeds(read(admin,'users/' + created.user.uid))).data().role,'exam');
    assert.equal((await campusRest(created.user)).status,200);
    const database = getDatabase(apps[0]);
    connectDatabaseEmulator(database,'127.0.0.1',9000);
    try {
      await assertSucceeds(set(ref(database,'campus/announcements/test'),{ title:'Campus test notice',body:'Demo only',at:Date.now() }));
    } finally {
      goOffline(database);
    }
    await sendPasswordResetEmail(secondary,address);
    await confirmPasswordReset(secondary,await actionCode(address,'PASSWORD_RESET'),'Updated-Test-58!');
    await signOut(secondary);
    await assert.rejects(signInWithEmailAndPassword(secondary,address,'Temporary-Test-58!'));
    const updated = await signInWithEmailAndPassword(secondary,address,'Updated-Test-58!');
    assert.equal(updated.user.uid,created.user.uid);
    execFileSync(process.execPath,['scripts/provision.mjs',projectId,'disable',address]);
    assert.equal((await read(admin,'users/' + created.user.uid)).data().active,false);
    await assert.rejects(signInWithEmailAndPassword(secondary,address,'Updated-Test-58!'));
  } finally {
    await Promise.all(apps.map(deleteApp));
  }
});

test('role records prevent anonymous, unverified, impersonation and self-promotion', async () => {
  await assertFails(read(env.unauthenticatedContext().firestore(),'offerings/mobile'));
  await assertFails(read(as('demo-student',false),'offerings/mobile'));
  await assertFails(read(as('demo-student',false),'users/demo-student'));
  await assertFails(read(as('demo-student',true,'demo1@cuiatk.edu.pk.example'),'offerings/mobile'));
  await assertSucceeds(read(student,'users/demo-student'));
  await assertSucceeds(change(admin,'users/demo-student',{ campus:'Attock Campus',batch:'Fall 2024' }));
  await assertFails(change(admin,'users/demo-student',{ batch:2024 }));
  await assertFails(change(student,'users/demo-student',{ campus:'Other campus' }));
  await assertFails(change(student,'users/demo-student',{ role:'admin',active:true }));
  await assertFails(change(exam,'users/demo-faculty',{ active:false }));
  await assertFails(write(admin,'users/bad-student',{ email:'wrong@example.test',name:'Unauthorized',role:'student',
    active:true,departmentId:'computing',registration:'x',program:'BS',semester:'4',section:'A' }));
  await assertSucceeds(change(admin,'users/demo-student-2',{ active:false }));
  await assertFails(read(as('demo-student-2'),'offerings/mobile'));
  await assertSucceeds(change(admin,'users/demo-student-2',{ active:true }));
});

test('enrollment and teaching assignments protect private records and class data', async () => {
  await assertSucceeds(read(student,'offerings/mobile'));
  await assertSucceeds(read(student,marks));
  await assertSucceeds(list(student,'offerings/mobile/members/demo-student/marks'));
  await assertFails(list(student,'offerings/mobile/members'));
  await assertFails(read(student,'offerings/mobile/members/demo-student-2/marks/quiz1'));
  await assertFails(change(student,marks,{ obtained:10 }));
  await assertFails(read(faculty,'offerings/software/members/demo-student/marks/quiz1'));
  await assertSucceeds(list(faculty,'offerings/mobile/members'));
  await assertSucceeds(write(admin,'courses/test',{ name:'Temporary course',code:'T101',credits:3,lab:false,departmentId:'computing' }));
  await assertSucceeds(deleteDoc(doc(admin,'courses/test')));
  await assertSucceeds(deleteDoc(doc(admin,'offerings/mobile/members/demo-student-2')));
  await assertFails(read(as('demo-student-2'),'offerings/mobile'));
  await assertSucceeds(write(admin,'offerings/mobile/members/demo-student-2',{ name:'Demo Hamza Tariq',registration:'DEMO-T2',role:'student' }));
});

test('attendance and marks validate ranges, lab types and all lock scopes', async () => {
  await assertSucceeds(change(faculty,attendance,{ status:'absent' }));
  await assertFails(change(faculty,attendance,{ status:'holiday' }));
  await assertFails(change(faculty,marks,{ obtained:11 }));
  await assertSucceeds(change(faculty,marks,{ obtained:9 }));
  await assertFails(write(as('demo-faculty-2'),'offerings/software/assessments/labFinal',{ day:today,maximum:100 }));
  await assertFails(write(faculty,'offerings/mobile/assessments/labFinal',{ day:today,maximum:25 }));
  await assertSucceeds(read(faculty,'offerings/mobile/assessments/labFinal'));
  for (const [scope,target] of [['class','mobile'],['course','mobile'],['section','section-a']]) {
    const path = 'locks/marks_' + scope + '_' + target;
    await assertSucceeds(write(admin,path,{ scope,target,kind:'marks',start:today,end:today,active:true }));
    await assertFails(change(faculty,marks,{ obtained:2 }));
    await assertFails(deleteDoc(doc(faculty,marks)));
    await assertSucceeds(change(admin,marks,{ obtained:8 }));
    await assertSucceeds(change(admin,path,{ active:false }));
    await assertSucceeds(change(faculty,marks,{ obtained:9 }));
  }
  const path = 'locks/attendance_class_mobile';
  await assertSucceeds(write(admin,path,{ scope:'class',target:'mobile',kind:'attendance',start:today,end:today,active:true }));
  await assertFails(change(faculty,attendance,{ status:'present' }));
  await assertSucceeds(change(admin,attendance,{ status:'present' }));
  await assertSucceeds(change(admin,path,{ active:false }));
  await assertSucceeds(deleteDoc(doc(faculty,attendance)));
  await assertSucceeds(write(faculty,attendance,{ part:'theory',day:today,status:'present' }));
});

test('department leave decisions, teacher attendance and published exams stay scoped', async () => {
  await assertSucceeds(list(head,'users',where('role','==','faculty'),where('departmentId','==','computing')));
  await assertFails(list(head,'users',where('role','==','faculty')));
  await assertSucceeds(list(head,'leaves',where('departmentId','==','computing')));
  await assertSucceeds(read(head,'users/demo-faculty/teacherAttendance/' + today));
  await assertFails(read(student,'users/demo-faculty/teacherAttendance/' + today));
  await assertFails(change(faculty,'leaves/example',{ status:'approved',remarks:'Unauthorized',reviewedAt:serverTimestamp(),reviewer:'demo-faculty' }));
  await assertSucceeds(change(head,'leaves/example',{ status:'approved',remarks:'Approved',reviewedAt:serverTimestamp(),reviewer:'demo-head' }));
  await assertFails(change(head,'leaves/example',{ status:'rejected',remarks:'Second decision',reviewedAt:serverTimestamp(),reviewer:'demo-head' }));
  await assertSucceeds(read(exam,'examRegistry/mobile'));
  await assertFails(read(student,'examRegistry/mobile'));
  await assertSucceeds(list(student,'offerings/mobile/papers'));
  await assertFails(list(faculty,'offerings/software/papers'));
  await assertFails(read(exam,'users/demo-student'));
  await assertSucceeds(list(student,'users/demo-student/results',where('published','==',true)));
  await assertFails(list(student,'users/demo-student-2/results',where('published','==',true)));
});

test('timetable, assignment and date-sheet writes are scoped to their portal roles', async () => {
  const slotPath = 'offerings/mobile/timetable/rollout-check';
  const slot = { weekday:2, start:'10:00', end:'11:00', room:'Lab 2', part:'lab' };
  await assertFails(write(faculty,slotPath,slot));
  await assertSucceeds(write(admin,slotPath,slot));
  assert.equal((await assertSucceeds(read(student,slotPath))).data().part,'lab');
  await assertFails(change(admin,slotPath,{ end:'09:00' }));
  await assertSucceeds(change(admin,slotPath,{ room:'Lab 3' }));
  await assertSucceeds(deleteDoc(doc(admin,slotPath)));

  const assignmentPath = 'offerings/mobile/assignments/rollout-check';
  const assignment = { title:'Practice PDF', description:'Fictional emulator assignment',
    due:new Date(Date.now() + 86400000), maximum:10, fileId:'' };
  await assertFails(write(student,assignmentPath,assignment));
  await assertSucceeds(write(faculty,assignmentPath,assignment));
  assert.equal((await assertSucceeds(read(student,assignmentPath))).data().maximum,10);
  await assertSucceeds(change(faculty,assignmentPath,{ maximum:15 }));
  await assertSucceeds(deleteDoc(doc(faculty,assignmentPath)));

  const { id, ...fixture } = { id:'rollout-check', ...(await read(exam,'examRegistry/mobile')).data() };
  const draft = { ...fixture, published:false };
  const registryPath = 'examRegistry/' + id;
  const studentPath = 'offerings/mobile/papers/' + id;
  await assertFails(write(faculty,registryPath,draft));
  await assertSucceeds(write(exam,registryPath,draft));
  await assertFails(write(exam,studentPath,draft));
  await assertFails(read(student,registryPath));
  const publish = writeBatch(exam);
  publish.update(doc(exam,registryPath),{ published:true });
  publish.set(doc(exam,studentPath),{ ...draft,published:true });
  await assertSucceeds(publish.commit());
  assert.equal((await assertSucceeds(read(student,studentPath))).data().published,true);
});

test('weekly attendance supports independent lectures, private marks and scoped weekly locks', async () => {
  const day = today;
  const id = day + '_theory_3';
  const lab = day + '_lab_3';
  const make = (part = 'theory', state = 'scheduled', slot = 3) => ({ day,part,state,slot });
  const session = 'offerings/mobile/attendanceSessions/' + id;
  const mark = 'offerings/mobile/members/demo-student/attendance/' + id;
  const first = (await read(admin,'semesters/current')).data().start;
  const firstMark = 'offerings/mobile/members/demo-student/attendance/' + first + '_theory';
  const secondMark = 'offerings/mobile/members/demo-student/attendance/' + day + '_theory_2';
  await assertFails(write(student,session,make()));
  await assertFails(write(as('demo-faculty-2'),session,make()));
  await assertSucceeds(write(faculty,session,make()));
  await assertSucceeds(write(faculty,'offerings/mobile/attendanceSessions/' + lab,make('lab')));
  await assertFails(write(as('demo-faculty-2'),'offerings/software/attendanceSessions/' + lab,make('lab')));
  await assertFails(write(faculty,mark,{ day,part:'lab',slot:3,status:'present' }));
  await assertFails(write(faculty,mark,{ day,part:'theory',slot:3,status:'present' }));
  const batch = writeBatch(faculty);
  batch.update(doc(faculty,session),{ state:'conducted' });
  batch.set(doc(faculty,mark),{ day,part:'theory',slot:3,status:'present' });
  await assertSucceeds(batch.commit());
  await assertSucceeds(read(student,session));
  await assertSucceeds(read(student,mark));
  await assertFails(read(as('demo-student-2'),mark));
  await assertFails(change(student,mark,{ status:'absent' }));
  assert.equal((await read(student,secondMark)).data().status,'absent');

  for (const [scope,target] of [['class','mobile'],['course','mobile'],['section','section-a']]) {
    const lock = 'locks/attendance_' + scope + '_' + target;
    await assertSucceeds(write(admin,lock,{ kind:'attendance',scope,target,start:day,end:day,active:false,weeks:{ 'current:2':true } }));
    await assertFails(change(faculty,mark,{ status:'absent' }));
    await assertFails(change(faculty,attendance,{ status:'absent' }));
    await assertFails(deleteDoc(doc(faculty,mark)));
    await assertFails(change(faculty,session,{ state:'cancelled' }));
    await assertFails(write(faculty,'offerings/mobile/attendanceSessions/' + day + '_theory_4',make('theory','scheduled',4)));
    await assertSucceeds(change(faculty,firstMark,{ status:'present' }));
    await assertSucceeds(change(admin,mark,{ status:'leave' }));
    await assertSucceeds(change(admin,lock,{ weeks:{} }));
    await assertSucceeds(change(faculty,mark,{ status:'notMarked' }));
  }
  await assertSucceeds(change(faculty,session,{ state:'cancelled' }));
  await assertFails(change(faculty,mark,{ status:'present' }));
  await assertSucceeds(change(faculty,session,{ state:'scheduled' }));
  await assertSucceeds(change(faculty,mark,{ status:'cancelled' }));
});

test('future marks and out-of-calendar lectures are rejected', async () => {
  const tomorrow = dayKey(new Date(Date.now() + 86400000));
  const sessionId = tomorrow + '_theory';
  const mark = 'offerings/mobile/members/demo-student/attendance/' + sessionId;
  await assertSucceeds(write(faculty,'offerings/mobile/attendanceSessions/' + sessionId,
    { day:tomorrow,part:'theory',slot:1,state:'scheduled' }));
  await assertFails(write(faculty,mark,{ day:tomorrow,part:'theory',slot:1,status:'absent' }));
  await assertFails(write(admin,mark,{ day:tomorrow,part:'theory',slot:1,status:'present' }));
  await assertSucceeds(write(faculty,mark,{ day:tomorrow,part:'theory',slot:1,status:'notMarked' }));
  const late = dayKey(new Date(Date.now() + 32 * 7 * 86400000));
  await assertFails(write(faculty,'offerings/mobile/attendanceSessions/' + late + '_theory',
    { day:late,part:'theory',slot:1,state:'scheduled' }));
});

test('week 16 keeps theory and lab distinct and future registers unmarked', async () => {
  const semester = (await read(admin,'semesters/current')).data();
  const weeks = teachingWeeks(semester);
  assert.equal(weeks.length,16);
  const { end:day } = weeks[15];
  for (const part of ['theory','lab']) {
    const id = lectureId(day,part,1);
    const session = 'offerings/mobile/attendanceSessions/' + id;
    const mark = 'offerings/mobile/members/demo-student/attendance/' + id;
    await assertSucceeds(write(faculty,session,{ day,part,slot:1,state:'scheduled' }));
    await assertSucceeds(read(student,session));
    await assertFails(write(faculty,mark,{ day,part,slot:1,status:'absent' }));
    await assertSucceeds(write(faculty,mark,{ day,part,slot:1,status:'notMarked' }));
    assert.equal((await read(student,mark)).data().part,part);
  }
});

test('non-overlapping date ranges combine independently with weekly locks', async () => {
  const first = (await read(admin,'semesters/current')).data().start;
  const history = 'offerings/mobile/members/demo-student/attendance/' + first + '_theory';
  const path = 'locks/attendance_class_mobile';
  await assertSucceeds(write(admin,path,{ kind:'attendance',scope:'class',target:'mobile',start:first,end:first,active:true,
    ranges:{ '2':{ start:today,end:today,active:true } },weeks:{ 'current:2':true } }));
  await assertFails(change(admin,path,{ ranges:{ '2':{ start:first,end:today,active:true } } }));
  await assertFails(change(faculty,history,{ status:'absent' }));
  await assertFails(change(faculty,attendance,{ status:'absent' }));
  await assertSucceeds(change(admin,path,{ active:false,weeks:{} }));
  await assertSucceeds(change(faculty,history,{ status:'present' }));
  await assertFails(change(faculty,attendance,{ status:'absent' }));
  await assertSucceeds(change(admin,path,{ ranges:{} }));
  await assertSucceeds(change(faculty,attendance,{ status:'present' }));
  const points = 'locks/marks_class_mobile';
  await assertSucceeds(write(admin,points,{ kind:'marks',scope:'class',target:'mobile',start:first,end:first,active:true,
    ranges:{ '2':{ start:today,end:today,active:true } } }));
  await assertFails(change(faculty,marks,{ obtained:3 }));
  await assertSucceeds(change(admin,points,{ ranges:{} }));
  await assertSucceeds(change(faculty,marks,{ obtained:8 }));
});

test('teacher lecture marks require admin and remain private to the teacher and department', async () => {
  const id = today + '_theory_2';
  const path = 'users/demo-faculty/teachingAttendance/mobile_' + id;
  await assertSucceeds(read(faculty,path));
  await assertSucceeds(read(head,path));
  await assertSucceeds(list(head,'offerings',where('teacherId','==','demo-faculty'),where('departmentId','==','computing'),
    where('semesterId','==','current')));
  await assertSucceeds(list(faculty,'offerings',where('teacherId','==','demo-faculty'),where('departmentId','==','computing'),
    where('semesterId','==','current')));
  await assertSucceeds(list(head,'offerings/mobile/attendanceSessions'));
  await assertFails(read(student,path));
  await assertFails(read(as('demo-faculty-2'),path));
  await assertFails(change(faculty,path,{ status:'absent' }));
  await assertFails(change(head,path,{ status:'leave' }));
  await assertFails(change(admin,path,{ slot:1 }));
  await assertSucceeds(change(admin,path,{ status:'leave' }));
});

test('ready files need ordered chunks, a matching link and authorized readers', async () => {
  const metadata = {
    owner:'demo-faculty',scope:'lecture',scopeId:'mobile',anchor:'test-material',name:'test.txt',
    mime:'text/plain',size:3,count:1,sha256:'a'.repeat(64),status:'uploading',createdAt:serverTimestamp(),
  };
  await assertFails(write(faculty,'files/bad-type',{ ...metadata,name:'bad.exe' }));
  await assertSucceeds(write(faculty,'files/' + files,metadata));
  await assertFails(change(faculty,'files/' + files,{ status:'ready' }));
  await assertFails(write(faculty,'files/' + files + '/chunks/01',{ index:0,data:'YWJj' }));
  await assertFails(write(faculty,'files/' + files + '/chunks/00',{ index:0,data:'!!!!' }));
  await assertSucceeds(write(faculty,'files/' + files + '/chunks/00',{ index:0,data:'YWJj' }));
  await assertSucceeds(change(faculty,'files/' + files,{ status:'ready' }));
  await assertFails(read(student,'files/' + files));
  await assertFails(write(faculty,'offerings/mobile/materials/wrong-anchor',{ title:'Wrong',description:'',fileId:files }));
  await assertSucceeds(write(faculty,'offerings/mobile/materials/test-material',{ title:'Test',description:'',fileId:files }));
  await assertSucceeds(read(student,'files/' + files + '/chunks/00'));
  await assertFails(read(as('demo-faculty-2'),'files/' + files + '/chunks/00'));
  await assertFails(change(faculty,'files/' + files,{ status:'deleting' }));
  await assertSucceeds(deleteDoc(doc(faculty,'offerings/mobile/materials/test-material')));
  await assertSucceeds(change(faculty,'files/' + files,{ status:'deleting' }));
  await assertSucceeds(deleteDoc(doc(faculty,'files/' + files + '/chunks/00')));
  await assertSucceeds(deleteDoc(doc(faculty,'files/' + files)));
});

test('submissions, notifications and preferences enforce ownership', async () => {
  const assignment = 'offerings/mobile/assignments/starter';
  const id = 'submission-test';
  await assertSucceeds(write(student,'files/' + id,{ owner:'demo-student',scope:'submission',scopeId:'mobile',anchor:'starter',name:'test.txt',
    mime:'text/plain',size:1,count:1,sha256:'a'.repeat(64),status:'uploading',createdAt:serverTimestamp() }));
  await assertSucceeds(write(student,'files/' + id + '/chunks/00',{ index:0,data:'YQ==' }));
  await assertSucceeds(change(student,'files/' + id,{ status:'ready' }));
  const submission = assignment + '/submissions/demo-student';
  await assertSucceeds(write(student,submission,{ fileId:id,submittedAt:serverTimestamp(),grade:null,feedback:'' }));
  await assertFails(read(as('demo-student-2'),'files/' + id));
  await assertSucceeds(read(faculty,'files/' + id + '/chunks/00'));
  await assertFails(change(student,submission,{ grade:20 }));
  await assertFails(change(faculty,submission,{ grade:21,feedback:'Too high' }));
  await assertSucceeds(change(faculty,submission,{ grade:18,feedback:'Reviewed' }));
  await assertSucceeds(write(faculty,'feeds/class_mobile/items/test',{ title:'Reminder',body:'Demo',at:serverTimestamp(),sender:'demo-faculty' }));
  await assertFails(write(faculty,'feeds/class_software/items/test',{ title:'Reminder',body:'Demo',at:serverTimestamp(),sender:'demo-faculty' }));
  await assertSucceeds(read(student,'feeds/class_mobile/items/test'));
  await assertSucceeds(write(head,'feeds/department_computing/items/test',{ title:'Staff note',body:'Demo',at:serverTimestamp(),sender:'demo-head' }));
  await assertFails(read(student,'feeds/department_computing/items/test'));
  await assertSucceeds(write(student,'users/demo-student/readNotices/test',{ at:serverTimestamp() }));
  await assertSucceeds(write(student,'users/demo-student/settings/preferences',{ theme:'dark' }));
  await assertFails(write(student,'users/demo-student-2/settings/preferences',{ theme:'light' }));
});

test('Firestore accepts six maximum-sized chunks and supports full cleanup', async () => {
  const id = 'max-size-file';
  const path = 'files/' + id;
  const payload = Buffer.alloc(CHUNK_BYTES,41).toString('base64');
  await assertSucceeds(write(faculty,path,{ owner:'demo-faculty',scope:'lecture',scopeId:'mobile',anchor:'large-lecture',
    name:'max.zip',mime:'application/zip',size:MAX_FILE_BYTES,count:6,sha256:'a'.repeat(64),
    status:'uploading',createdAt:serverTimestamp() }));
  const paths = Array.from({ length:6 },(_,index) => path + '/chunks/0' + index);
  for (const [index,chunk] of paths.entries()) await assertSucceeds(write(faculty,chunk,{ index,data:payload }));
  await assertSucceeds(change(faculty,path,{ status:'ready' }));
  assert.equal((await read(faculty,paths[5])).data().data.length,699052);
  await assertSucceeds(change(faculty,path,{ status:'deleting' }));
  for (const chunk of paths) await assertSucceeds(deleteDoc(doc(faculty,chunk)));
  await assertSucceeds(deleteDoc(doc(faculty,path)));
});
