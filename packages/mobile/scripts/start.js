const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

function getLanIp() {
  const interfaces = os.networkInterfaces();
  for (const entries of Object.values(interfaces)) {
    if (!entries) continue;
    for (const entry of entries) {
      if (entry.family === 'IPv4' && !entry.internal) {
        return entry.address;
      }
    }
  }
  return 'localhost';
}

function hasEnvOverride(envPath) {
  if (process.env.EXPO_PUBLIC_API_URL) return true;
  if (!fs.existsSync(envPath)) return false;
  const content = fs.readFileSync(envPath, 'utf8');
  return /^\s*EXPO_PUBLIC_API_URL\s*=/m.test(content);
}

const projectRoot = path.resolve(__dirname, '..');
const envPath = path.join(projectRoot, '.env');
const env = { ...process.env };

if (!hasEnvOverride(envPath)) {
  const port = env.BACKEND_PORT || '3001';
  env.EXPO_PUBLIC_API_URL = `http://${getLanIp()}:${port}/api/v1`;
  console.log(`Using EXPO_PUBLIC_API_URL=${env.EXPO_PUBLIC_API_URL}`);
}

const expoCli = require.resolve('expo/bin/cli', { paths: [projectRoot] });
const child = spawn(
  process.execPath,
  [expoCli, 'start', ...process.argv.slice(2)],
  {
    cwd: projectRoot,
    env,
    stdio: 'inherit',
  },
);

child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 0);
});
