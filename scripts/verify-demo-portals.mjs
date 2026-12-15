import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { demoIdentities,demoUid,demoWorkspacePath } from '../models/demoAccess.mjs';
import { demoId,dept,pinnedStudentDetails,sampleCourses,termId } from './live-demo-fixture.mjs';
import { lectureId,teachingWeeks } from '../utils/attendance.mjs';
import { assessmentSections,markTotals } from '../utils/assessmentSections.mjs';

const { loadLocalEnvironment,readLiveConfig } = createRequire(import.meta.url)('./firebase-environment.cjs');
loadLocalEnvironment();
const config = readLiveConfig();
if (process.argv[2] === '--project' && process.argv[3] !== config.projectId) throw new Error('Unexpected live project.');
const checkRefresh = process.argv.includes('--academic-refresh');
const database = 'https://firestore.googleapis.com/v1/projects/' + config.projectId + '/databases/(default)/documents/';
const signIn = 'https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=' + encodeURIComponent(config.apiKey);
const offering = demoId + '-mobile-' + createHash('sha256').update(demoUid('faculty')).digest('hex').slice(0,10);
const suffix = offering.slice((demoId + '-mobile').length);
const classPath = 'offerings/' + offering;

const checks = {
  admin:['departments/' + dept, 'users/' + demoUid('student'), 'courses/' + demoId + '-mobile'],
  exam:['examRegistry/' + offering + '-final', classPath],
  departmentHead:['leaves/' + demoId + suffix + '-approved', 'users/' + demoUid('faculty')],
  faculty:[classPath + '/members/' + demoUid('student'), classPath + '/assessments/labFinal',
    classPath + '/materials/demo-notes',classPath + '/assignments/demo-assignment-1'],
  student:[classPath + '/assignments/demo-assignment-1',classPath + '/papers/' + offering + '-final',
    classPath + '/timetable/demo-theory',classPath + '/members/' + demoUid('student') + '/marks/labFinal',
    'users/' + demoUid('student') + '/results/' + demoId + '-previous-3'],
};

for (const [role,email] of Object.entries(demoIdentities)) {
  const password = process.env['CUPORTAL_PASSWORD_' + role.toUpperCase()] || process.env.CUPORTAL_DEMO_PASSWORD;
  if (!password) throw new Error('Set the temporary Firebase password for ' + role + ' in this terminal.');
  const session = await fetch(signIn,{ method:'POST',redirect:'error',signal:AbortSignal.timeout(12000),
    headers:{ 'Content-Type':'application/json' },body:JSON.stringify({ email,password,returnSecureToken:true }) });
  assert.equal(session.status,200,role + ' sign-in');
  const { idToken,localId } = await session.json();
  const claims = JSON.parse(Buffer.from(idToken.split('.')[1],'base64url').toString());
  if (role === 'student') assert.equal(claims.cuportalDemoProfileUid,demoUid(role));
  else assert.equal(localId,demoUid(role));
  assert.equal(claims.cuportalDemoRole,role);
  if (role !== 'student') assert.equal(claims.email_verified,false);

  const read = (path,scope = demoWorkspacePath + '/') => fetch(database + scope + path,{
    headers:{ Authorization:'Bearer ' + idToken },redirect:'error',signal:AbortSignal.timeout(12000),
  });
  const profile = await read('users/' + demoUid(role));
  assert.equal(profile.status,200,role + ' scoped profile');
  const { fields } = await profile.json();
  assert.equal(fields.role.stringValue,role);
  assert.equal(fields.active.booleanValue,true);
  assert.equal(fields.email.stringValue,email);
  const results = await Promise.all(checks[role].map((path) => read(path)));
  for (const [index,result] of results.entries()) {
    assert.equal(result.status,200,role + ' ' + checks[role][index]);
    await result.body?.cancel();
  }
  const production = await read('departments/' + dept,'');
  assert.equal(production.status,403,role + ' production Firestore must deny');
  await production.body?.cancel();

  for (const [path,expected] of [['demoCampus/announcements',200],['campus/announcements',401]]) {
    const board = await fetch(config.databaseURL + '/' + path + '.json?auth=' + encodeURIComponent(idToken),
      { redirect:'error',signal:AbortSignal.timeout(12000) });
    assert.equal(board.status,expected,role + ' ' + path);
    await board.body?.cancel();
  }

  if (role === 'student') {
    if (checkRefresh) {
      for (const [field,value] of Object.entries(pinnedStudentDetails)) {
        assert.equal(fields[field]?.stringValue,value,'student profile ' + field);
      }
      const department = await read('departments/' + dept);
      assert.equal((await department.json()).fields?.name?.stringValue,'Computer Science');
      for (const course of sampleCourses) {
        const id = demoId + '-' + course.key + suffix;
        const root = 'offerings/' + id;
        const paths = [
          root, root + '/members/' + demoUid('student') + '/marks/quiz4', root + '/materials/demo-notes',
          root + '/assignments/demo-assignment-4', root + '/timetable/demo-theory',root + '/papers/' + id + '-final',
          'users/' + demoUid('student') + '/memberships/' + id,
        ];
        const responses = await Promise.all(paths.map((path) => read(path)));
        responses.forEach((response,index) => assert.equal(response.status,200,paths[index]));
        const liveCourse = (await responses[0].json()).fields;
        assert.equal(liveCourse.code.stringValue,course.code);
        assert.equal(liveCourse.title.stringValue,course.name);
        assert.equal(liveCourse.lab.booleanValue,course.lab);
        await Promise.all(responses.slice(1).map((response) => response.body?.cancel()));
      }
      console.log('student — personalized profile and all six linked course records verified.');
    }
    const calendar = await (await read('semesters/' + termId)).json();
    const weeks = teachingWeeks({ start:calendar.fields.start.stringValue,weeks:Number(calendar.fields.weeks.integerValue) });
    assert.equal(weeks.length,16);
    const dates = [lectureId(weeks[0].start,'theory',1),lectureId(weeks[15].start,'theory',1)];
    const labDate = new Date(Date.parse(weeks[15].start + 'T12:00:00Z') + 2 * 86400000).toISOString().slice(0,10);
    dates.push(lectureId(labDate,'lab',1));
    for (const id of dates) {
      const attendance = await read(classPath + '/attendanceSessions/' + id);
      assert.equal(attendance.status,200,id);
      await attendance.body?.cancel();
    }
    const response = await read(classPath + '/members/' + demoUid('student') + '/marks?pageSize=30');
    assert.equal(response.status,200,'student marks collection');
    const { documents } = await response.json();
    const marks = new Map(documents.map(({ name,fields }) => [name.split('/').at(-1),{
      obtained:Number(fields.obtained.integerValue ?? fields.obtained.doubleValue),
      maximum:Number(fields.maximum.integerValue ?? fields.maximum.doubleValue),
    }]));
    for (const part of ['theory','lab']) {
      for (const section of assessmentSections(part)) {
        const total = markTotals(section.items,marks);
        assert.equal(total.published,section.items.length,section.title);
        assert.ok(total.maximum > 0 && total.percentage >= 0);
      }
    }
    console.log('student — actual Firestore marks verified in all five categories; Week 1 and Week 16 records preserved.');
  }
  console.log(role + ' — existing credentials, active profile, scoped data and regular-workspace denial verified.');
}
