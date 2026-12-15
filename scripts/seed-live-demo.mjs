import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { validEmail,isStudentEmail } from '../models/portal.mjs';
import { dayKey } from '../utils/academic.mjs';
import { connectLiveDemo } from './live-demo-api.mjs';
import { academicFixture,catalog,demoId,demoProfile,dept,termId,sampleCourses } from './live-demo-fixture.mjs';

const knownRoles = ['admin','exam','departmentHead','faculty','student'];
const [mode,argument] = process.argv.slice(2);
if (!['--catalog','--student','--accounts'].includes(mode) || (mode !== '--catalog' && !argument)) {
  throw new Error('Usage: node scripts/seed-live-demo.mjs --catalog | --student EMAIL | --accounts LOCAL_JSON_FILE');
}
const addresses = mode === '--accounts' ? JSON.parse(readFileSync(argument,'utf8'))
  : mode === '--student' ? { student:argument } : {};
const entries = Object.entries(addresses).map(([role,email]) => [role,String(email).trim().toLowerCase()]);
if (entries.some(([role,email]) => !knownRoles.includes(role) || !validEmail(email) || (role === 'student' && !isStudentEmail(email))) ||
  new Set(entries.map(([,email]) => email)).size !== entries.length) {
  throw new Error('Provide a distinct authorized email for each role. Student email must end in @cuiatk.edu.pk.');
}

const live = await connectLiveDemo();
const people = {};
const proposed = [];
for (const [role,email] of entries) {
  const identity = await live.lookUp(email);
  let profile = demoProfile(role,email);
  if (identity) {
    if (identity.disabled) throw new Error('The existing ' + role + ' Auth account is disabled and was preserved.');
    const stored = await live.doc('users/' + identity.localId);
    if (stored.status === 200) {
      const fields = stored.data.fields || {};
      const text = (key) => fields[key]?.stringValue;
      if (text('role') !== role || text('email')?.toLowerCase() !== email || fields.active?.booleanValue !== true ||
        (['faculty','departmentHead'].includes(role) && text('departmentId') !== dept)) {
        throw new Error('The existing ' + role + ' profile has a different role, scope or activation. It was preserved.');
      }
      profile = { ...profile,name:text('name') || profile.name,registration:text('registration') || profile.registration };
    }
  }
  proposed.push({ role,email,identity,profile });
}

const today = dayKey();
const term = await live.doc('semesters/' + termId);
const { semester,entries:base } = catalog(today,term.data.fields?.start?.stringValue);
const catalogReport = await live.createOnly(base);
console.log('Demo catalog — created ' + catalogReport.created + ', preserved ' + catalogReport.preserved + '.');

for (const { role,email,identity,profile } of proposed) {
  const record = identity || await live.createIdentity(email,randomBytes(42).toString('base64url'));
  const uid = record.localId;
  const result = await live.createOnly([['users/' + uid,profile]]);
  // A concurrent author could have created a profile while the account was being resolved.
  const active = (await live.doc('users/' + uid)).data.fields || {};
  if (active.role?.stringValue !== role || active.active?.booleanValue !== true || active.email?.stringValue !== email) {
    throw new Error('A concurrent profile change prevented safe authorization for ' + role + '.');
  }
  await live.putCampusIfAbsent('campusAccess/' + uid,email);
  if (role === 'admin') await live.setAdminClaim(record);
  people[role] = { uid, profile };
  console.log(role + ' — ' + (identity ? 'existing Auth identity preserved' : 'Auth identity created') +
    ', profile ' + (result.created ? 'created' : 'preserved') + ', email ' + (record.emailVerified ? 'verified' : 'verification pending') + '.');
}

if (people.student || people.faculty) {
  for (const course of sampleCourses) {
    const report = await live.createOnly(academicFixture(people,semester,today,[course]));
    console.log(course.code + ' — created ' + report.created + ', preserved ' + report.preserved + '.');
  }
}
const noticeCreated = await live.putCampusIfAbsent('campus/announcements/' + demoId,{
  title:'CuPortal practice records',body:'The practice semester and its academic records are fictional.',at:Date.now(),
});
console.log('Private campus demo notice — ' + (noticeCreated ? 'created.' : 'preserved.'));
