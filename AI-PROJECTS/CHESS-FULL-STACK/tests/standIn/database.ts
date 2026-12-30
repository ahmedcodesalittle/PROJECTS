import { readFileSync, readdirSync } from 'node:fs';
import { PGlite, type Transaction } from '@electric-sql/pglite';

/** The parts of a Supabase database that the migrations rely on. */
const SUPABASE = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  create schema auth;
  grant usage on schema auth, public to anon, authenticated, service_role;
  create table auth.users (
    id uuid primary key default gen_random_uuid(),
    email text unique,
    password text,
    details jsonb not null default '{}',
    created_at timestamptz not null default now()
  );
  create function auth.uid() returns uuid language sql stable as $$
    select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid
  $$;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
`;

const MIGRATIONS = 'supabase/migrations';

/** A real Postgres, in memory, with the project's own migrations applied. */
export async function standInDatabase(): Promise<PGlite> {
  const db = await PGlite.create();
  await db.exec(SUPABASE);
  for (const file of readdirSync(MIGRATIONS).sort()) await db.exec(readFileSync(`${MIGRATIONS}/${file}`, 'utf8'));
  return db;
}

export type Role = 'anon' | 'authenticated' | 'service_role';

/** Runs queries as one person, under the same rules the real server would apply. */
export function as<Result>(db: PGlite, role: Role, user: string | null, work: (tx: Transaction) => Promise<Result>) {
  return db.transaction(async (tx) => {
    await tx.query('select set_config($1, $2, true)', ['request.jwt.claims', user ? JSON.stringify({ sub: user, role }) : '']);
    await tx.exec(`set local role ${role}`);
    return work(tx);
  });
}
