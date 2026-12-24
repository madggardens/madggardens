import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const config = readFileSync(resolve('supabase/config.toml'), 'utf8');
const projectId =
  process.env.SUPABASE_LOCAL_PROJECT_ID ??
  config.match(/^project_id\s*=\s*"([A-Za-z0-9_-]+)"/m)?.[1];

if (!projectId || !/^[A-Za-z0-9_-]+$/.test(projectId)) {
  throw new Error('No se ha encontrado un identificador de proyecto local válido.');
}

const container = `supabase_db_${projectId}`;
const psqlArguments = [
  'exec',
  '-i',
  container,
  'psql',
  '-v',
  'ON_ERROR_STOP=1',
  '-U',
  'supabase_admin',
  '-d',
  'postgres',
];
const inspection = execFileSync(
  'docker',
  [
    ...psqlArguments,
    '-Atc',
    `select count(*)
     from pg_indexes
     where schemaname = 'storage'
       and indexname in (
         'objects_bucket_id_name_version_key',
         'idx_objects_current_version',
         'idx_objects_null_version'
       )
       and indexdef like '%name COLLATE "C"%'`,
  ],
  { encoding: 'utf8' },
).trim();

if (inspection === '3') {
  console.log('Los índices locales de Storage ya son compatibles.');
  process.exit(0);
}

const repair = `
begin;

drop index if exists storage.objects_bucket_id_name_version_key;
create unique index objects_bucket_id_name_version_key
  on storage.objects (bucket_id, name collate "C", version)
  nulls not distinct;

drop index if exists storage.idx_objects_current_version;
create unique index idx_objects_current_version
  on storage.objects (bucket_id, name collate "C")
  where archived_at is null;

drop index if exists storage.idx_objects_null_version;
create unique index idx_objects_null_version
  on storage.objects (bucket_id, name collate "C")
  where not is_versioned;

commit;
`;

const result = spawnSync('docker', psqlArguments, {
  encoding: 'utf8',
  input: repair,
  stdio: ['pipe', 'pipe', 'pipe'],
});

if (result.status !== 0) {
  throw new Error(
    result.stderr || result.stdout || 'No se han podido reparar los índices locales.',
  );
}

console.log('Índices locales de Storage reparados correctamente.');
