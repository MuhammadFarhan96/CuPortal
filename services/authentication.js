import { deleteApp, initializeApp } from 'firebase/app';
import {
  connectAuthEmulator, createUserWithEmailAndPassword, deleteUser, initializeAuth,
  inMemoryPersistence, reload, sendEmailVerification, sendPasswordResetEmail,
  signInWithEmailAndPassword, signOut,
} from 'firebase/auth';
import { doc, writeBatch } from 'firebase/firestore';
import { randomUUID as cryptoSafeId } from 'expo-crypto';
import { emulatorHost } from '../config/firebaseConfig';
import { isStudentEmail, roles, validEmail } from '../models/portal.mjs';
import { activeDemoAccess, auth, db, options, scopedPath } from './firebase';
import { syncCampusAccess } from './campus';

const messages = {
  'auth/invalid-credential': 'Use the email registered for this CuPortal environment. Choose Forgot password to set or reset your password.',
  'auth/invalid-email': 'Enter a valid email address.',
  'auth/email-already-in-use': 'An Authentication account already uses this address. Link its UID in Admin.',
  'auth/weak-password': 'Choose a password with at least eight characters.',
  'auth/too-many-requests': 'Too many attempts. Wait a moment and try again.',
  'auth/network-request-failed': 'Could not reach Firebase. Check your connection and try again.',
  'auth/user-disabled': 'This account has been disabled.',
  'permission-denied': 'Access was denied. Check authorization, assignment or record locks.',
  unavailable: 'Firebase is unavailable. Check your connection and try again.',
};

export const errorText = (error) => messages[error?.code] || error?.message || 'Something went wrong. Try again.';
export const signIn = (email, password) => signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
export const recover = (email) => sendPasswordResetEmail(auth, email.trim().toLowerCase());
export const resendVerification = () => sendEmailVerification(auth.currentUser);
export const refreshIdentity = async () => {
  await reload(auth.currentUser);
  await auth.currentUser.getIdToken(true);
  return auth.currentUser;
};
export const logOut = () => signOut(auth);

export function accountFields(values) {
  const record = {
    name: values.name.trim(), email: values.email.trim().toLowerCase(), role: values.role,
    active: values.active !== false, departmentId: (values.departmentId || '').trim(),
    registration: (values.registration || '').trim(), program: (values.program || '').trim(),
    semester: (values.semester || '').trim(), section: (values.section || '').trim(),
    ...(values.campus ? { campus:values.campus.trim() } : {}),
    ...(values.batch ? { batch:values.batch.trim() } : {}),
  };
  if (!record.name || !validEmail(record.email) || !roles[record.role]) throw new Error('Enter a name, role and valid email.');
  if (record.role === 'student' && (!isStudentEmail(record.email) || !record.registration || !record.program ||
    !record.departmentId || !record.semester || !record.section)) {
    throw new Error('Students require a university email, registration, department, program, semester and section.');
  }
  if (['faculty', 'departmentHead'].includes(record.role) && !record.departmentId) {
    throw new Error('Select the staff member’s department.');
  }
  return record;
}

export async function saveAccount(uid, record) {
  if (!record.active) await syncCampusAccess(uid, null);
  const batch = writeBatch(db);
  batch.set(doc(db, scopedPath('users/' + uid)), record);
  batch.set(doc(db, scopedPath('audit/' + cryptoSafeId())), {
    actor: auth.currentUser.uid, action: 'profile.write', target: 'users/' + uid, at: new Date(),
  });
  await batch.commit();
  if (!record.active) return true;
  try {
    await syncCampusAccess(uid, record.email);
    return true;
  } catch {
    return false;
  }
}

export async function createAccount(values) {
  if (activeDemoAccess()) throw new Error('New demonstration identities are provisioned by the project operator.');
  const record = accountFields(values);
  if (record.role === 'admin') throw new Error('Provision administrators with the trusted local script.');
  if (values.uid) {
    const uid = values.uid.trim();
    const campusSynced = await saveAccount(uid, record);
    return { uid, verificationSent: false, campusSynced };
  }
  if (values.password.length < 8) throw new Error('Choose a temporary password of at least eight characters.');
  const secondary = initializeApp(options, 'provision-' + cryptoSafeId());
  const secondaryAuth = initializeAuth(secondary, { persistence: inMemoryPersistence });
  if (emulatorHost) connectAuthEmulator(secondaryAuth, 'http://' + emulatorHost + ':9099', { disableWarnings: true });
  let user;
  let provisioned = false;
  try {
    ({ user } = await createUserWithEmailAndPassword(secondaryAuth, record.email, values.password));
    const campusSynced = await saveAccount(user.uid, record);
    provisioned = true;
    try {
      await sendEmailVerification(user);
      return { uid: user.uid, verificationSent: true, campusSynced };
    } catch {
      return { uid: user.uid, verificationSent: false, campusSynced };
    }
  } catch (error) {
    if (user && !provisioned) {
      try { await deleteUser(user); } catch { /* An unlinked account has no academic access. */ }
    }
    throw error;
  } finally {
    await signOut(secondaryAuth).catch(() => {});
    await deleteApp(secondary);
  }
}
