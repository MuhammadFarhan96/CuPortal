import assert from 'node:assert/strict';
import { test } from 'node:test';
import environment from '../../scripts/firebase-environment.cjs';

const settings = {
  EXPO_PUBLIC_FIREBASE_API_KEY:'test-client-key',
  EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN:'cuportal-eb37e.firebaseapp.com',
  EXPO_PUBLIC_FIREBASE_PROJECT_ID:'cuportal-eb37e',
  EXPO_PUBLIC_FIREBASE_APP_ID:'1:123:web:abc123',
  EXPO_PUBLIC_FIREBASE_DATABASE_URL:'https://cuportal-eb37e-default-rtdb.firebaseio.com/',
};

test('live configuration pins Auth and Realtime Database to the intended Firebase project', () => {
  assert.equal(environment.readLiveConfig(settings).databaseURL,settings.EXPO_PUBLIC_FIREBASE_DATABASE_URL.slice(0,-1));
  for (const override of [
    { EXPO_PUBLIC_FIREBASE_PROJECT_ID:'demo-cuportal' },
    { EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN:'example.org' },
    { EXPO_PUBLIC_FIREBASE_DATABASE_URL:'https://another-app.firebaseio.com' },
    { EXPO_PUBLIC_FIREBASE_DATABASE_URL:'https://cuportal-eb37e-default-rtdb.firebaseio.com/private' },
    { EXPO_PUBLIC_FIREBASE_API_KEY:'' },
  ]) assert.throws(() => environment.readLiveConfig({ ...settings, ...override }));
});
