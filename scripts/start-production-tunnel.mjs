import {spawn} from 'node:child_process';
import {existsSync, readFileSync, writeFileSync} from 'node:fs';

const envPath = '.env';
const port = '3000';
let appProcess;
let tunnelProcess;

const run = (command, args) =>
  new Promise((resolve, reject) => {
    const child = spawn(command, args, {stdio: 'inherit'});
    child.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`${command} ${args.join(' ')} exited ${code}`))));
  });

const cleanupStaleServers = () =>
  run('bash', [
    '-lc',
    'fuser -k 3000/tcp 2>/dev/null || true; fuser -k 3001/tcp 2>/dev/null || true; rm -rf .next',
  ]);

const updatePublicBaseUrl = (url) => {
  const line = `PUBLIC_BASE_URL=${url}`;
  if (!existsSync(envPath)) {
    writeFileSync(envPath, `${line}\n`);
    return;
  }
  const current = readFileSync(envPath, 'utf8');
  writeFileSync(envPath, current.match(/^PUBLIC_BASE_URL=/m) ? current.replace(/^PUBLIC_BASE_URL=.*$/m, line) : `${current.trimEnd()}\n${line}\n`);
};

const stopAll = () => {
  appProcess?.kill('SIGINT');
  tunnelProcess?.kill('SIGINT');
};

process.on('SIGINT', () => {
  stopAll();
  process.exit(0);
});

await cleanupStaleServers();

tunnelProcess = spawn('npx', ['--yes', 'cloudflared', 'tunnel', '--url', `http://localhost:${port}`], {shell: true});

const handleTunnelOutput = async (chunk) => {
  const text = chunk.toString();
  process.stdout.write(text);
  const match = text.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/i);
  if (!match || appProcess) return;

  const url = match[0];
  updatePublicBaseUrl(url);
  console.log(`\nPUBLIC_BASE_URL updated to ${url}\nBuilding production app...\n`);
  await run('npm', ['run', 'build']);
  appProcess = spawn('npm', ['run', 'start', '--', '--port', port], {stdio: 'inherit', shell: true});
};

tunnelProcess.stdout.on('data', handleTunnelOutput);
tunnelProcess.stderr.on('data', handleTunnelOutput);
tunnelProcess.on('exit', () => appProcess?.kill('SIGINT'));
