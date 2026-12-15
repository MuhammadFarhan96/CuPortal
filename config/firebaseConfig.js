// Replace these public client settings or populate .env.local.
export const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
  databaseURL: process.env.EXPO_PUBLIC_FIREBASE_DATABASE_URL,
};

const requestedMode = process.env.EXPO_PUBLIC_FIREBASE_MODE;
const requestedHost = process.env.EXPO_PUBLIC_EMULATOR_HOST;
export const firebaseMode = __DEV__ && (requestedMode === 'emulator' || (!requestedMode && requestedHost))
  ? 'emulator' : 'live';
export const emulatorHost = firebaseMode === 'emulator' ? requestedHost : '';
