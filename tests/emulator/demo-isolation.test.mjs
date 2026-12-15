import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment,assertSucceeds,assertFails } from '@firebase/rules-unit-testing';
import { doc,getDoc,setDoc,updateDoc } from 'firebase/firestore';
import { demoIdentities,demoUid,demoWorkspacePath } from '../../models/demoAccess.mjs';

test('unverified demo identities stay isolated and cannot change their role', async () => {
  const env = await initializeTestEnvironment({ projectId:'demo-cuportal-isolation',
    firestore:{ rules:readFileSync('firestore.deployed.rules','utf8') } });
  const prefix = demoWorkspacePath + '/';
  const uid = demoUid('student');
  const authUid = 'project-local-student-auth';
  const email = demoIdentities.student;
  const person = { email,role:'student',name:'Demo student',active:true,registration:'DEMO-1',departmentId:'demo',
    program:'Demo',semester:'Demo',section:'Demo' };
  try {
    await env.withSecurityRulesDisabled(async (context) => {
      const db = context.firestore();
      await setDoc(doc(db,prefix + 'users/' + uid),person);
      await setDoc(doc(db,'users/' + authUid),person);
      await setDoc(doc(db,prefix + 'departments/isolation-check'),{ name:'Demo department' });
      await setDoc(doc(db,'departments/isolation-check'),{ name:'Protected department' });
    });
    const claims = { email,email_verified:false,cuportalDemo:true,cuportalDemoRole:'student',cuportalDemoProfileUid:uid };
    const demo = env.authenticatedContext(authUid,claims).firestore();
    const verifiedDemo = env.authenticatedContext(authUid,{ ...claims,email_verified:true }).firestore();
    const verifiedRegular = env.authenticatedContext(authUid,{ email,email_verified:true }).firestore();
    const noClaim = env.authenticatedContext(authUid,{ email,email_verified:false }).firestore();
    const wrongAddress = env.authenticatedContext(authUid,{ ...claims,email:'wrong@example.test' }).firestore();
    await assertSucceeds(getDoc(doc(demo,prefix + 'users/' + uid)));
    await assertSucceeds(getDoc(doc(demo,prefix + 'departments/isolation-check')));
    await assertSucceeds(getDoc(doc(verifiedRegular,'departments/isolation-check')));
    await assertFails(getDoc(doc(verifiedRegular,prefix + 'departments/isolation-check')));
    await assertFails(getDoc(doc(verifiedDemo,'departments/isolation-check')));
    await assertFails(getDoc(doc(noClaim,prefix + 'departments/isolation-check')));
    await assertFails(getDoc(doc(wrongAddress,prefix + 'departments/isolation-check')));
    await assertFails(updateDoc(doc(demo,prefix + 'users/' + uid),{ role:'admin' }));
    await assertSucceeds(setDoc(doc(demo,prefix + 'users/' + uid + '/settings/preferences'),{ theme:'dark' }));
    await env.withSecurityRulesDisabled(async (context) =>
      updateDoc(doc(context.firestore(),prefix + 'users/' + uid),{ active:false }));
    await assertFails(getDoc(doc(demo,prefix + 'departments/isolation-check')));
  } finally {
    await env.cleanup();
  }
});
