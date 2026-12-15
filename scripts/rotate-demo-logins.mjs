import { connectLiveDemo } from './live-demo-api.mjs';
import { demoIdentities,demoUid,demoWorkspacePath } from '../models/demoAccess.mjs';

const oldStudentEmail = 'demo1@cuiatk.edu.pk';
const passwords = Object.fromEntries(Object.keys(demoIdentities).map((role) => [
  role, process.env['CUPORTAL_PASSWORD_' + role.toUpperCase()],
]));
if (Object.values(passwords).some((value) => !value || value.length < 6)) {
  throw new Error('Set the five CUPORTAL_PASSWORD_* variables in this terminal.');
}
const live = await connectLiveDemo(demoWorkspacePath);
const accounts = await Promise.all(Object.entries(demoIdentities).map(async ([role,email]) => {
  const account = await live.lookUp(email);
  if (!account || account.disabled || (role !== 'student' && account.localId !== demoUid(role))) {
    throw new Error('Could not confirm the authorized Auth identity for ' + role + '.');
  }
  if ((account.providerUserInfo || []).some(({ providerId }) => providerId !== 'password')) {
    throw new Error('An external identity provider is linked to ' + role + '. It was preserved.');
  }
  const path = 'users/' + demoUid(role);
  const profile = (await live.doc(path)).data.fields;
  const previous = profile?.email?.stringValue;
  if (profile?.role?.stringValue !== role || profile.active?.booleanValue !== true ||
    (previous !== email && !(role === 'student' && previous === oldStudentEmail))) {
    throw new Error('The isolated profile differs from the expected ' + role + ' profile.');
  }
  return { role,email,account,path };
}));

for (const { role,email,account,path } of accounts) {
  if (role === 'student') {
    await live.updateProfileEmail(path,oldStudentEmail,email);
    await live.updateCampusEmail('demoCampusAccess/' + demoUid(role),oldStudentEmail,email);
  }
  await live.setDemoClaim(account,role,passwords[role],role === 'student' ? demoUid(role) : undefined);
  console.log(role + ' — Firebase password updated; role and academic document ID preserved.');
}
