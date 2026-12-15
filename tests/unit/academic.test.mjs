import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AcademicPolicy, assessmentItems, authorize, isStudentEmail } from '../../models/portal.mjs';
import { attendanceRate, campusDeadline, campusWeekday, dateRange, dayKey, examConflicts, finalNeeded, gpa, numberValue, validDay, validTime, weightedPointsEarned } from '../../utils/academic.mjs';
import { CHUNK_BYTES, joinBytes, MAX_FILE_BYTES, splitBytes } from '../../utils/chunks.mjs';

test('student email requires the exact domain', () => {
  assert.equal(isStudentEmail(' DEMO@CUIATK.EDU.PK '),true);
  for (const value of ['a@evilcuiatk.edu.pk','a@cuiatk.edu.pk.example','a@x@cuiatk.edu.pk','@cuiatk.edu.pk','a b@cuiatk.edu.pk']) {
    assert.equal(isStudentEmail(value),false,value);
  }
});

test('authorization requires a verified email and active matching profile', () => {
  const identity = { email:'demo@cuiatk.edu.pk',emailVerified:true };
  const profile = { role:'student',email:identity.email,active:true,departmentId:'demo',registration:'DEMO',program:'BS' };
  assert.equal(authorize(identity,profile),true);
  for (const invalid of [null,{ ...profile,active:false },{ ...profile,email:'other@cuiatk.edu.pk' },{ ...profile,registration:'' }]) {
    assert.equal(authorize(identity,invalid),false);
  }
  assert.equal(authorize({ ...identity,emailVerified:false },profile),false);
});

test('theory and lab assessments are distinct', () => {
  assert.equal(assessmentItems.filter((row) => !row.lab).length,10);
  assert.equal(assessmentItems.filter((row) => row.lab).length,6);
  assert.equal(new Set(assessmentItems.map((row) => row.id)).size,16);
});

test('attendance uses recorded present and absent days', () => {
  assert.equal(attendanceRate([]),null);
  assert.equal(attendanceRate([{ status:'present' },{ status:'absent' },{ status:'leave' }]),50);
});

test('strict date ranges, time and Pakistan deadlines', () => {
  assert.equal(validDay('2028-02-29'),true);
  assert.equal(validDay('2026-02-29'),false);
  assert.equal(validTime('24:00'),false);
  assert.deepEqual(dateRange('2028-02-28','2028-03-01'),['2028-02-28','2028-02-29','2028-03-01']);
  assert.throws(() => dateRange('2028-01-01','2028-01-15'));
  assert.equal(campusDeadline('2028-05-01','10:45').toISOString(),'2028-05-01T05:45:00.000Z');
  const evening = new Date('2028-04-30T19:10:00Z');
  assert.equal(dayKey(evening),'2028-05-01');
  assert.equal(campusWeekday(evening),1);
});

test('exam conflict covers room, teacher and section with exclusive end time', () => {
  const exam = { id:'a',day:'2028-05-01',start:'10:00',end:'11:00',room:'D-101',teacherId:'X',sectionId:'A' };
  const others = [
    { ...exam,id:'room',room:' d-101 ',teacherId:'Y',sectionId:'B' },
    { ...exam,id:'teacher',room:'D-102',sectionId:'B' },
    { ...exam,id:'section',room:'D-103',teacherId:'Z' },
    { ...exam,id:'adjacent',start:'11:00',end:'12:00' },
    { ...exam,id:'date',day:'2028-05-02' },
    exam,
  ];
  assert.deepEqual(examConflicts(exam,others).map((row) => row.id),['room','teacher','section']);
});

test('weighted GPA, grade policy and final marks estimates', () => {
  assert.equal(gpa([{ credits:3,points:4 },{ credits:4,points:3 }]),3.43);
  assert.equal(gpa([]),null);
  assert.equal(finalNeeded(70,40,40,100),75);
  assert.equal(finalNeeded(95,30,40,100),162.5);
  assert.equal(finalNeeded(10,20,40,100),0);
  assert.equal(finalNeeded(70,40,0,100),null);
  assert.equal(new AcademicPolicy({ grades:[{ label:'F',minimum:0 },{ label:'A',minimum:85 }] }).gradeFor(90).label,'A');
  assert.equal(weightedPointsEarned(assessmentItems,[{ id:'quiz1',obtained:8,maximum:10 },{ id:'midterm',obtained:30,maximum:40 }],
    { quiz:20,midterm:40,final:40 }),34);
  assert.throws(() => numberValue('', 'Marks',0,10));
  assert.throws(() => numberValue('11','Marks',0,10));
});

test('chunk reconstruction preserves exact boundaries and maximum payload', () => {
  for (const size of [1,CHUNK_BYTES,CHUNK_BYTES + 1,MAX_FILE_BYTES]) {
    const bytes = Uint8Array.from({ length:size },(_,index) => index % 251);
    const chunks = splitBytes(bytes);
    assert.equal(chunks.length,Math.ceil(size / CHUNK_BYTES));
    assert.deepEqual(joinBytes(chunks,size),bytes);
  }
  assert.throws(() => splitBytes(new Uint8Array(MAX_FILE_BYTES + 1)));
  assert.throws(() => splitBytes(new Uint8Array(0)));
  assert.throws(() => joinBytes([new Uint8Array(1)],CHUNK_BYTES + 1));
});
