const { spawn } = require('node:child_process');
const { loadLocalEnvironment, readLiveConfig } = require('./firebase-environment.cjs');

const [mode, ...args] = process.argv.slice(2);
try {
  loadLocalEnvironment();
  if (mode === 'live') {
    const config = readLiveConfig();
    console.log('CuPortal live Firebase project: ' + config.projectId);
  } else if (mode === 'emulator') {
    if (!process.env.EXPO_PUBLIC_EMULATOR_HOST?.trim()) {
      throw new Error('Set EXPO_PUBLIC_EMULATOR_HOST to your PC’s LAN address or the device emulator’s host bridge.');
    }
    console.log('CuPortal emulator project: demo-cuportal');
  } else {
    throw new Error('Choose live or emulator mode.');
  }
  const child = spawn(process.execPath, [require.resolve('expo/bin/cli'), 'start', '--go', ...args], {
    env: { ...process.env, EXPO_PUBLIC_FIREBASE_MODE: mode }, stdio: 'inherit',
  });
  child.once('error', (error) => { console.error(error.message); process.exitCode = 1; });
  child.once('exit', (code) => { process.exitCode = code ?? 1; });
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
