import {spawn} from 'node:child_process';
import {existsSync, readFileSync, writeFileSync} from 'node:fs';

const envPath = '.env';
const port = '3000';
let nextProcess;
let tunnelProcess;

const updatePublicBaseUrl = (url) => {
  const line = `PUBLIC_BASE_URL=${url}`;
  if (!existsSync(envPath)) {
    writeFileSync(envPath, `${line}\n`);
    return;
  }

  const current = readFileSync(envPath, 'utf8');
  const next = current.match(/^PUBLIC_BASE_URL=/m)
    ? current.replace(/^PUBLIC_BASE_URL=.*$/m, line)
    : `${current.trimEnd()}\n${line}\n`;
  writeFileSync(envPath, next);
};

const startNext = () => {
  nextProcess = spawn('npm', ['run', 'dev:clean', '--', '--port', port], {
    stdio: 'inherit',
    shell: true,
  });
};

const cleanupStaleNext = () =>
  new Promise((resolve) => {
    const cleanup = spawn('sh', ['-c', "pkill -f 'next dev' || true; pkill -f 'next-server' || true"], {
      stdio: 'ignore',
    });
    cleanup.on('exit', () => resolve());
  });

const stopAll = () => {
  nextProcess?.kill('SIGINT');
  tunnelProcess?.kill('SIGINT');
};

process.on('SIGINT', () => {
  stopAll();
  process.exit(0);
});

process.on('SIGTERM', () => {
  stopAll();
  process.exit(0);
});

await cleanupStaleNext();

tunnelProcess = spawn('npx', ['--yes', 'cloudflared', 'tunnel', '--url', `http://localhost:${port}`], {
  shell: true,
});

tunnelProcess.stdout.on('data', (chunk) => {
  const text = chunk.toString();
  process.stdout.write(text);

  const match = text.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/i);
  if (match && !nextProcess) {
    const url = match[0];
    updatePublicBaseUrl(url);
    console.log(`\nPUBLIC_BASE_URL updated to ${url}\n`);
    startNext();
  }
});

tunnelProcess.stderr.on('data', (chunk) => {
  const text = chunk.toString();
  process.stderr.write(text);

  const match = text.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/i);
  if (match && !nextProcess) {
    const url = match[0];
    updatePublicBaseUrl(url);
    console.log(`\nPUBLIC_BASE_URL updated to ${url}\n`);
    startNext();
  }
});

tunnelProcess.on('exit', (code) => {
  if (code !== 0) {
    console.error(`Cloudflare tunnel exited with code ${code}.`);
  }
  nextProcess?.kill('SIGINT');
});
