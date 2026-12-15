import { connectLiveDemo } from './live-demo-api.mjs';
import { academicFixture,catalog,demoProfile,demoId,termId,sampleCourses } from './live-demo-fixture.mjs';
import { demoIdentities,demoUid,demoWorkspacePath } from '../models/demoAccess.mjs';
import { dayKey } from '../utils/academic.mjs';

const password = process.env.CUPORTAL_DEMO_PASSWORD;
if (!password || password.length < 12) throw new Error('Set the approved demonstration password in CUPORTAL_DEMO_PASSWORD.');
const live = await connectLiveDemo(demoWorkspacePath);
const roster = await Promise.all(Object.entries(demoIdentities).map(async ([role,email]) => {
  const existing = await live.lookUp(email);
  if (existing && (existing.localId !== demoUid(role) || existing.disabled)) {
    throw new Error('The existing Auth identity for ' + role + ' is not an active CuPortal demonstration identity. Its credentials were preserved.');
  }
  return { role,email,existing };
}));
const people = {};
for (const { role,email,existing } of roster) {
  const user = existing || await live.createIdentity(email,password,demoUid(role));
  if (user.localId !== demoUid(role)) throw new Error('Unexpected Auth UID for ' + role);
  const profile = demoProfile(role,email);
  await live.createOnly([['users/' + user.localId,profile]]);
  const stored = (await live.doc('users/' + user.localId)).data.fields;
  if (stored?.role?.stringValue !== role || stored.email?.stringValue !== email ||
    stored.active?.booleanValue !== true) throw new Error('The existing demo role profile was preserved for ' + role);
  await live.putCampusIfAbsent('demoCampusAccess/' + user.localId,email);
  await live.setDemoClaim(user,role,existing ? password : undefined);
  people[role] = { uid:user.localId,profile };
  console.log(role + ' — authorized demo identity and scoped profile ready.');
}

const today = dayKey();
const storedTerm = await live.doc('semesters/' + termId);
const { semester,entries } = catalog(today,storedTerm.data.fields?.start?.stringValue);
const result = await live.createOnly(entries);
for (const course of sampleCourses) {
  const report = await live.createOnly(academicFixture(people,semester,today,[course]));
  result.created += report.created;
  result.preserved += report.preserved;
}
await live.putCampusIfAbsent('demoCampus/announcements/' + demoId,{
  title:'CuPortal project workspace',body:'This workspace contains sample configurations and fictional academic records.',at:Date.now(),
});
console.log('Isolated academic documents created: ' + result.created + '; existing documents preserved: ' + result.preserved + '.');
