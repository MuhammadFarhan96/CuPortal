import { getApp, getApps, initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, getReactNativePersistence, initializeAuth } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';
import { connectDatabaseEmulator, getDatabase } from 'firebase/database';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { emulatorHost, firebaseConfig, firebaseMode } from '../config/firebaseConfig';
import { demoUid, demoWorkspacePath } from '../models/demoAccess.mjs';

const projectId = 'demo-cuportal';
const options = firebaseMode === 'emulator' ? {
  apiKey: 'local-emulator-key', projectId, appId: '1:123:web:cuportal',
  authDomain: projectId + '.firebaseapp.com',
  databaseURL: 'https://' + projectId + '-default-rtdb.firebaseio.com',
} : firebaseConfig;

export const configured = firebaseMode === 'emulator' ? Boolean(emulatorHost) :
  Boolean(options.apiKey && options.projectId && options.appId && options.authDomain);
const existing = getApps().some((item) => item.name === '[DEFAULT]');
export const app = configured ? (existing ? getApp() : initializeApp(options)) : null;
export const auth = app ? (existing ? getAuth(app) : initializeAuth(app, {
  persistence: getReactNativePersistence(AsyncStorage),
})) : null;
export const db = app ? getFirestore(app) : null;
export const announcementsDb = app && options.databaseURL ? getDatabase(app) : null;
let demoAccessRole = null;

export function setDemoAccess(role) { demoAccessRole = role; }
export function activeDemoAccess() { return demoAccessRole; }
export function academicUid() { return demoAccessRole ? demoUid(demoAccessRole) : auth.currentUser?.uid; }
export function scopedPath(path) { return demoAccessRole ? demoWorkspacePath + '/' + path : path; }

if (auth && emulatorHost && !existing) {
  connectAuthEmulator(auth, 'http://' + emulatorHost + ':9099', { disableWarnings: true });
  connectFirestoreEmulator(db, emulatorHost, 8080);
  if (announcementsDb) connectDatabaseEmulator(announcementsDb, emulatorHost, 9000);
}

export { options };
