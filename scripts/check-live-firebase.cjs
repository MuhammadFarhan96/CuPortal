const { loadLocalEnvironment, readLiveConfig } = require('./firebase-environment.cjs');
const { randomUUID } = require('node:crypto');

async function check(label, url, describe) {
  try {
    const response = await fetch(url, { redirect:'error',signal:AbortSignal.timeout(12000) });
    const description = await describe(response);
    console.log(label + ': HTTP ' + response.status + ' — ' + description);
    if (!response.bodyUsed) await response.body?.cancel();
    return response.status;
  } catch {
    console.log(label + ': could not reach the endpoint.');
    return null;
  }
}

async function checkPasswordProvider(apiKey) {
  const url = new URL('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword');
  url.searchParams.set('key',apiKey);
  try {
    const response = await fetch(url,{
      method:'POST',headers:{ 'Content-Type':'application/json' },redirect:'error',signal:AbortSignal.timeout(12000),
      body:JSON.stringify({ email:'availability-' + randomUUID() + '@example.invalid',
        password:randomUUID(),returnSecureToken:false }),
    });
    const body = await response.json();
    const error = body.error?.message;
    if (['INVALID_LOGIN_CREDENTIALS','EMAIL_NOT_FOUND','INVALID_PASSWORD'].includes(error)) {
      console.log('Firebase Email/Password: expected rejection for a nonexistent account. Provider is reachable.');
      return true;
    }
    if (error === 'OPERATION_NOT_ALLOWED' || error === 'PASSWORD_LOGIN_DISABLED') {
      console.log('Firebase Email/Password: the provider is disabled.');
    } else {
      console.log('Firebase Email/Password: HTTP ' + response.status + ' did not confirm provider availability.');
    }
  } catch {
    console.log('Firebase Email/Password: could not verify provider availability.');
  }
  return false;
}

async function main() {
  loadLocalEnvironment();
  const config = readLiveConfig();
  console.log('Client configuration validated for ' + config.projectId + '.');
  const authUrl = new URL('https://identitytoolkit.googleapis.com/v1/projects');
  authUrl.searchParams.set('key',config.apiKey);
  const firestore = 'https://firestore.googleapis.com/v1/projects/' + config.projectId + '/databases/(default)/documents/policies/default';
  const results = await Promise.all([
    check('Firebase Auth project endpoint',authUrl,({ status }) => status === 200 ? 'project configuration reachable' : 'project configuration request denied or unavailable'),
    check('Default Firestore anonymous read',firestore,async (response) => {
      if ([401,403].includes(response.status)) return 'access denied as expected';
      if (response.status !== 404) return 'review the current rules';
      const error = await response.json().catch(() => null);
      return /database .*does not exist|database .*not found/i.test(error?.error?.message || '')
        ? 'the default database does not exist' : 'database or document unavailable';
    }),
    check('Realtime Database anonymous campus read',config.databaseURL + '/campus/announcements.json?shallow=true',
      ({ status }) => status === 403 || status === 401 ? 'access denied as expected' : status === 404 ? 'instance unavailable' : 'review the current rules'),
    checkPasswordProvider(config.apiKey),
  ]);
  if (results[0] !== 200 || ![401,403].includes(results[1]) || ![401,403].includes(results[2]) || !results[3]) process.exitCode = 1;
  console.log('Authenticated access, provider activation and deployed rule versions require separate verification.');
}

main().catch((error) => { console.error(error.message); process.exitCode = 1; });
