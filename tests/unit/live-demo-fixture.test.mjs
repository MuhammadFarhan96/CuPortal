import assert from 'node:assert/strict';
import { test } from 'node:test';
import { academicFixture,catalog,demoId,demoProfile,sampleCourses } from '../../scripts/live-demo-fixture.mjs';

test('live demo fixture links authorized students and covers all 16 weeks without future absences', () => {
  const today = '2026-12-14';
  const { semester } = catalog(today);
  const people = { student:{ uid:'student-uid',profile:demoProfile('student','test@cuiatk.edu.pk') } };
  const records = academicFixture(people,semester,today);
  const paths = new Map(records);
  assert.equal(paths.size,records.length);
  assert.equal(paths.get('offerings/' + demoId + '-mobile').code,'CSC303');
  const root = 'offerings/' + demoId + '-mobile';
  assert.ok(paths.has(root + '/members/student-uid'));
  for (const [path,value] of paths) {
    if (path.includes('/attendance/') && value.day > today) assert.equal(value.status,'notMarked');
  }
  const sessions = records.filter(([path]) => path.startsWith(root + '/attendanceSessions/')).map(([,value]) => value);
  assert.equal(sessions.filter(({ part }) => part === 'lab').length,16);
  assert.equal(sessions.filter(({ part }) => part === 'theory').length,16);
  assert.ok(sessions.some(({ state,day }) => state === 'conducted' && day <= today));
  assert.ok(sessions.some(({ state,day }) => state === 'scheduled' && day > today));
  assert.ok(paths.has(root + '/members/student-uid/marks/quiz4'));
  assert.ok(paths.has(root + '/members/student-uid/marks/final'));
  assert.ok(paths.has(root + '/members/student-uid/marks/labFinal'));
  assert.ok(paths.has(root + '/materials/demo-notes'));
  assert.ok(paths.has(root + '/assignments/demo-assignment-4'));
  assert.equal(paths.get('users/' + demoId + '-fictional-faculty').active,false);
});

test('each sample course fits an atomic import and links teaching, enrollment and coursework', () => {
  const today = '2026-12-15';
  const { semester } = catalog(today);
  const student = { uid:'student-uid',profile:demoProfile('student','fa24-bcs-018@cuiatk.edu.pk') };
  assert.equal(student.profile.name,'Farhan');
  assert.equal(student.profile.registration,'FA24-BCS-018');
  assert.equal(new Set(sampleCourses.map(({ code }) => code)).size,6);
  for (const course of sampleCourses) {
    const records = academicFixture({ student },semester,today,[course]);
    const paths = new Map(records);
    assert.equal(paths.size,records.length);
    assert.ok(records.length < 450);
    const id = demoId + '-' + course.key;
    const root = 'offerings/' + id;
    assert.ok(paths.has('users/' + student.uid + '/memberships/' + id));
    assert.equal(paths.get(root + '/members/' + student.uid).name,student.profile.name);
    assert.equal(paths.has(root + '/members/' + student.uid + '/marks/labFinal'),course.lab);
    assert.equal(paths.has(root + '/timetable/demo-lab'),course.lab);
    assert.ok(paths.has(root + '/assignments/demo-assignment-4'));
    assert.ok(paths.has(root + '/papers/' + id + '-final'));
  }
});
