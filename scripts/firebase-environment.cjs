const { existsSync } = require('node:fs');
const { loadEnvFile } = require('node:process');

const projectId = 'cuportal-eb37e';
const clientFields = ['API_KEY', 'AUTH_DOMAIN', 'PROJECT_ID', 'APP_ID', 'DATABASE_URL'];

function loadLocalEnvironment() {
  for (const file of ['.env.local', '.env']) {
    if (existsSync(file)) loadEnvFile(file);
  }
}

function readLiveConfig(env = process.env, expectedProject = projectId) {
  const read = (key) => env['EXPO_PUBLIC_FIREBASE_' + key]?.trim();
  const missing = clientFields.filter((key) => !read(key));
  if (missing.length) throw new Error('Missing Firebase settings: ' + missing.map((key) => 'EXPO_PUBLIC_FIREBASE_' + key).join(', '));
  if (read('PROJECT_ID') !== expectedProject) throw new Error('Expected Firebase project ' + expectedProject + '.');
  if (read('AUTH_DOMAIN') !== expectedProject + '.firebaseapp.com') throw new Error('The Firebase Auth domain does not match the target project.');
  if (!/^1:\d+:web:[a-f0-9]+$/i.test(read('APP_ID'))) throw new Error('Firebase app ID must be the registered Web app ID.');
  const url = new URL(read('DATABASE_URL'));
  const databaseHost = expectedProject + '-default-rtdb';
  const isDefaultDatabase = url.hostname === databaseHost + '.firebaseio.com' ||
    url.hostname === expectedProject + '.firebaseio.com' ||
    new RegExp('^' + databaseHost + '[.][a-z0-9-]+[.]firebasedatabase[.]app$').test(url.hostname);
  if (!isDefaultDatabase || url.protocol !== 'https:' || url.port || url.username || url.password ||
    url.pathname !== '/' || url.search || url.hash) {
    throw new Error('Realtime Database URL must be the HTTPS root of this project’s default instance.');
  }
  return { apiKey:read('API_KEY'), authDomain:read('AUTH_DOMAIN'), projectId:expectedProject, appId:read('APP_ID'), databaseURL:url.origin };
}

module.exports = { loadLocalEnvironment, readLiveConfig, projectId };
