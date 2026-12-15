import { limitToLast, onValue, push, query, ref, serverTimestamp, set } from 'firebase/database';
import { emulatorHost } from '../config/firebaseConfig';
import { activeDemoAccess, announcementsDb, auth, options } from './firebase';

const format = (value) => Object.entries(value || {}).map(([id, data]) => ({ id, ...data }))
  .sort((a, b) => b.at - a.at);
const boardPath = () => (activeDemoAccess() ? 'demoCampus' : 'campus') + '/announcements';

export function subscribeCampus(onData, onError) {
  if (!announcementsDb) return () => {};
  return onValue(query(ref(announcementsDb, boardPath()), limitToLast(30)),
    (snapshot) => onData(format(snapshot.val())), onError);
}

export async function fetchCampus() {
  if (!announcementsDb) throw new Error('Configure a Realtime Database URL to use the campus board.');
  if (!auth.currentUser) throw new Error('Sign in to refresh campus announcements.');
  const board = boardPath();
  const token = await auth.currentUser.getIdToken();
  const base = emulatorHost
    ? 'http://' + emulatorHost + ':9000/' + board + '.json?ns=demo-cuportal-default-rtdb'
    : options.databaseURL.replace(/\/$/, '') + '/' + board + '.json?';
  const query = new URLSearchParams({ orderBy: '"$key"', limitToLast: '30', auth: token });
  const response = await fetch(base + (emulatorHost ? '&' : '') + query.toString());
  if (!response.ok) throw new Error('Campus board returned HTTP ' + response.status + '.');
  return format(await response.json());
}

export const publishCampus = (title, body) => push(ref(announcementsDb, boardPath()), { title, body, at: serverTimestamp() });
export const syncCampusAccess = (uid, email) => announcementsDb
  ? set(ref(announcementsDb, (activeDemoAccess() ? 'demoCampusAccess/' : 'campusAccess/') + uid), email) : Promise.resolve();
