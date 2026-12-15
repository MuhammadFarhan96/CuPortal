import process from 'node:process';
import { applicationDefault, deleteApp, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { getDatabase } from 'firebase-admin/database';
import { isStudentEmail, roles } from '../models/portal.mjs';

const [project,command,identity,role,name,departmentId = '',registration = '',program = '',semester = '',section = ''] = process.argv.slice(2);
if (!project || !['authorize','disable','enable'].includes(command) || !identity) {
  throw new Error('Usage: node scripts/provision.mjs PROJECT authorize EMAIL_OR_UID ROLE NAME [DEPARTMENT REGISTRATION PROGRAM SEMESTER SECTION] or PROJECT disable|enable EMAIL_OR_UID');
}
const emulator = process.env.FIREBASE_AUTH_EMULATOR_HOST && process.env.FIRESTORE_EMULATOR_HOST;
if (emulator && project !== 'demo-cuportal') throw new Error('Use demo-cuportal with emulators.');
if (!emulator && (project.startsWith('demo-') || process.env.CUPORTAL_CONFIRM_PROJECT !== project)) {
  throw new Error('Set CUPORTAL_CONFIRM_PROJECT to the exact live project ID before running this script.');
}
const databaseURL = emulator
  ? process.env.FIREBASE_DATABASE_EMULATOR_HOST && 'http://' + process.env.FIREBASE_DATABASE_EMULATOR_HOST + '?ns=demo-cuportal-default-rtdb'
  : process.env.CUPORTAL_DATABASE_URL;
if (!emulator && databaseURL) {
  const url = new URL(databaseURL);
  const host = url.hostname;
  const matchesProject = host === project + '.firebaseio.com' ||
    host.startsWith(project + '-default-rtdb.') || host === project + '-default-rtdb.firebaseio.com';
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash || !matchesProject ||
    !(host.endsWith('.firebaseio.com') || host.endsWith('.firebasedatabase.app'))) {
    throw new Error('CUPORTAL_DATABASE_URL must be the verified default RTDB URL for this project.');
  }
}
const options = { projectId:project, ...(databaseURL ? { databaseURL } : {}) };
const app = initializeApp(emulator ? options : { ...options, credential:applicationDefault() });
const auth = getAuth(app);
const db = getFirestore(app);
const campus = databaseURL ? getDatabase(app) : null;
const user = identity.includes('@') ? await auth.getUserByEmail(identity) : await auth.getUser(identity);
const userRef = db.doc('users/' + user.uid);

async function updateRecord(record) {
  const batch = db.batch();
  batch.set(userRef,record,{ merge:true });
  batch.set(db.collection('audit').doc(),{ actor:'trusted-local-script',action:'account.' + command,
    target:userRef.path,at:FieldValue.serverTimestamp() });
  await batch.commit();
}

try {
if (command === 'authorize') {
  if (!roles[role] || !name?.trim() || !user.email) throw new Error('A valid role, display name and Firebase email are required.');
  if (role === 'student' && (!isStudentEmail(user.email) || ![departmentId,registration,program,semester,section].every(Boolean))) {
    throw new Error('Provide a university email and complete academic profile.');
  }
  if (['faculty','departmentHead'].includes(role) && !departmentId) throw new Error('Provide the authorized department ID.');
  if (campus) await campus.ref('campusAccess/' + user.uid).set(null);
  await auth.setCustomUserClaims(user.uid,{ ...user.customClaims,campusAdmin:role === 'admin' && !user.disabled });
  await updateRecord({ email:user.email.toLowerCase(),role,name:name.trim(),departmentId,registration,program,semester,section,active:!user.disabled });
  if (campus && !user.disabled) await campus.ref('campusAccess/' + user.uid).set(user.email.toLowerCase());
} else {
  const record = (await userRef.get()).data();
  if (!record) throw new Error('Authorize an academic profile before changing its activation.');
  if (command === 'disable') {
    if (campus) await campus.ref('campusAccess/' + user.uid).set(null);
    await updateRecord({ active:false });
  }
  await auth.updateUser(user.uid,{ disabled:command === 'disable' });
  await auth.setCustomUserClaims(user.uid,{ ...user.customClaims,campusAdmin:command === 'enable' && record.role === 'admin' });
  if (command === 'disable') await auth.revokeRefreshTokens(user.uid);
  else {
    await updateRecord({ active:true });
    if (campus) await campus.ref('campusAccess/' + user.uid).set(user.email.toLowerCase());
  }
}
console.log('Updated authorization for UID ' + user.uid + ' in ' + project + '.');
} finally {
  campus?.goOffline();
  await deleteApp(app);
}
