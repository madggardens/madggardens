import { spawn, spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, sep } from 'node:path';

type SupabaseStatus = {
  API_URL: string;
  DB_URL: string;
  PUBLISHABLE_KEY: string;
  SECRET_KEY: string;
};

const isWindows = process.platform === 'win32';
const npm = isWindows ? 'npm.cmd' : 'npm';
const npx = isWindows ? 'npx.cmd' : 'npx';
const playwrightRoot = resolve('.playwright');
const e2eRoot = resolve(playwrightRoot, `e2e-project-${process.pid}-${Date.now()}`);
const sourceTemp = resolve('supabase/.temp');
const projectId = `madggardens-e2e-${process.pid}`;

if (!e2eRoot.startsWith(`${playwrightRoot}${sep}`)) {
  throw new Error('Unexpected E2E project path.');
}
mkdirSync(playwrightRoot, { recursive: true });
writeFileSync(resolve(playwrightRoot, 'e2e-project-path'), e2eRoot, 'utf8');
cpSync('supabase', resolve(e2eRoot, 'supabase'), {
  recursive: true,
  filter: (source) => {
    const absoluteSource = resolve(source);
    return absoluteSource !== sourceTemp && !absoluteSource.startsWith(`${sourceTemp}${sep}`);
  },
});
const e2eConfig = resolve(e2eRoot, 'supabase/config.toml');
writeFileSync(
  e2eConfig,
  readFileSync(e2eConfig, 'utf8')
    .replace(/^project_id = "madggardens"/m, `project_id = "${projectId}"`)
    .replace(/^(port|shadow_port) = 5432([0-9])$/gm, '$1 = 5532$2')
    .replace(/(https?:\/\/(?:localhost|127\.0\.0\.1)):3000/g, '$1:43000'),
);

function run(command: string, args: string[], env = process.env) {
  const result = spawnSync(command, args, { env, shell: isWindows, stdio: 'inherit' });
  if (result.status !== 0) {
    if (result.error) process.stderr.write(`${result.error.message}\n`);
    process.exit(result.status ?? 1);
  }
}

run(npx, ['supabase', '--workdir', e2eRoot, 'start']);
run(npx, ['supabase', '--workdir', e2eRoot, 'db', 'reset']);
run(npm, ['run', 'fix:local-storage'], { ...process.env, SUPABASE_LOCAL_PROJECT_ID: projectId });

const statusResult = spawnSync(npx, ['supabase', '--workdir', e2eRoot, 'status', '-o', 'json'], {
  encoding: 'utf8',
  shell: isWindows,
});
if (statusResult.status !== 0) {
  process.stderr.write(statusResult.stderr);
  process.exit(statusResult.status ?? 1);
}

const status = JSON.parse(statusResult.stdout) as SupabaseStatus;
run(npm, ['run', 'import:service-area:offline'], {
  ...process.env,
  DATABASE_URL: status.DB_URL,
});

const environment = {
  ...process.env,
  VITE_SUPABASE_URL: status.API_URL,
  VITE_SUPABASE_PUBLISHABLE_KEY: status.PUBLISHABLE_KEY,
  SUPABASE_URL: status.API_URL,
  SUPABASE_SECRET_KEY: status.SECRET_KEY,
  APP_BASE_URL: 'http://127.0.0.1:43000',
  ALLOWED_ORIGINS: 'http://127.0.0.1:43000',
  PORT: '43000',
  VITE_CACHE_DIR: 'node_modules/.vite-e2e',
  CURSOR_SIGNING_SECRET: 'e2e-cursor-signing-secret-with-at-least-32-characters',
  CRON_SECRET: 'e2e-cron-secret-with-at-least-16-characters',
};

run(npm, ['run', 'build'], environment);

const server = spawn(process.execPath, ['.output/server/index.mjs'], {
  env: environment,
  stdio: 'inherit',
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => server.kill(signal));
}

server.on('exit', (code) => process.exit(code ?? 0));
