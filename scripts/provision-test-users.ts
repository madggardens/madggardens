import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';

import { createClient, type User } from '@supabase/supabase-js';
import { config } from 'dotenv';

import { localTestAccountPassword, stagingProjectRef, testAccounts } from '../shared/test-accounts';

type TestEnvironment = 'local' | 'staging';

function argument(name: string) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function readEnvironment(): TestEnvironment {
  const value = argument('--environment');
  if (value === 'local' || value === 'staging') return value;
  throw new Error('Usa --environment local o --environment staging.');
}

function assertSafeTarget(environment: TestEnvironment, supabaseUrl: string) {
  const host = new URL(supabaseUrl).hostname;
  const isLocal = host === 'localhost' || host === '127.0.0.1';
  const deploymentEnvironment = (process.env.APP_ENV ?? '').toLowerCase();

  if (environment === 'local' && !isLocal) {
    throw new Error('El aprovisionamiento local solo puede apuntar a localhost o 127.0.0.1.');
  }

  if (deploymentEnvironment === 'production') {
    throw new Error('Las cuentas de prueba están prohibidas en producción.');
  }

  if (environment === 'staging') {
    if (isLocal)
      throw new Error('El aprovisionamiento de staging no puede apuntar a una base local.');
    if (deploymentEnvironment && !['preview', 'staging'].includes(deploymentEnvironment)) {
      throw new Error('Staging requiere APP_ENV con valor preview o staging.');
    }
  }
}

const environment = readEnvironment();
config({
  path: environment === 'local' ? '.env.local' : '.env.preview.local',
  quiet: true,
});

function runSupabase(arguments_: string[]) {
  const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
  return execFileSync(npx, ['supabase', ...arguments_], {
    encoding: 'utf8',
    shell: process.platform === 'win32',
  });
}

function environmentCredentials(selectedEnvironment: TestEnvironment) {
  if (selectedEnvironment === 'local') {
    const status = JSON.parse(runSupabase(['status', '-o', 'json'])) as {
      API_URL: string;
      SECRET_KEY: string;
    };
    return { supabaseUrl: status.API_URL, secretKey: status.SECRET_KEY };
  }

  const keys = JSON.parse(
    runSupabase(['projects', 'api-keys', '--project-ref', stagingProjectRef, '--output', 'json']),
  ) as Array<{ api_key: string; name: string; type: string }>;
  const serviceRole = keys.find((key) => key.name === 'service_role' && key.type === 'legacy');
  if (!serviceRole)
    throw new Error('No se encontró la clave service_role del proyecto de staging.');
  return {
    supabaseUrl: `https://${stagingProjectRef}.supabase.co`,
    secretKey: serviceRole.api_key,
  };
}

const { supabaseUrl, secretKey } = environmentCredentials(environment);
assertSafeTarget(environment, supabaseUrl);

const client = createClient(supabaseUrl, secretKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function findUserByEmail(email: string): Promise<User | undefined> {
  for (let page = 1; ; page += 1) {
    const result = await client.auth.admin.listUsers({ page, perPage: 1000 });
    if (result.error) throw result.error;
    const user = result.data.users.find((candidate) => candidate.email?.toLowerCase() === email);
    if (user) return user;
    if (result.data.users.length < 1000) return undefined;
  }
}

for (const account of testAccounts) {
  const existing = await findUserByEmail(account.email);
  const resetLocalFixturePassword =
    environment === 'local' && existing?.app_metadata.local_fixture_password_version !== 1;
  const appMetadata = {
    ...(existing?.app_metadata ?? {}),
    role: account.role,
    test_account: true,
    ...(environment === 'local' ? { local_fixture_password_version: 1 } : {}),
  };

  if (existing) {
    const needsUpdate =
      existing.app_metadata.role !== account.role ||
      existing.app_metadata.test_account !== true ||
      !existing.email_confirmed_at ||
      resetLocalFixturePassword;
    if (!needsUpdate) {
      process.stdout.write(`Verificada ${account.email} (${account.role}) en ${environment}.\n`);
      continue;
    }

    const result = await client.auth.admin.updateUserById(existing.id, {
      app_metadata: appMetadata,
      email_confirm: true,
      ...(resetLocalFixturePassword ? { password: localTestAccountPassword } : {}),
    });
    if (result.error) throw result.error;
    process.stdout.write(`Actualizada ${account.email} (${account.role}) en ${environment}.\n`);
    continue;
  }

  const result = await client.auth.admin.createUser({
    email: account.email,
    email_confirm: true,
    app_metadata: appMetadata,
    password: environment === 'local' ? localTestAccountPassword : randomUUID(),
  });
  if (result.error) throw result.error;
  process.stdout.write(`Creada ${account.email} (${account.role}) en ${environment}.\n`);
}
