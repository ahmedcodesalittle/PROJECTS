import { createHash, createHmac, randomBytes } from 'node:crypto';
import { type IncomingMessage, type ServerResponse, createServer } from 'node:http';
import type { PGlite } from '@electric-sql/pglite';
import { type Role, as, standInDatabase } from './database';

/**
 * Just enough of Supabase to test accounts against: sign-in, with a pretend Google, and the few kinds of query the
 * app makes. The database behind it is real, and so are its access rules.
 */

export const PUBLISHABLE_KEY = 'sb_publishable_stand_in';
export const SECRET_KEY = 'sb_secret_stand_in';
const SIGNING_KEY = 'only-ever-used-by-the-tests';
const HOUR = 3600;

type User = { id: string; email: string; details: Record<string, string>; created_at: string };
type Answer = { status?: number; body?: unknown; headers?: Record<string, string> };

const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
const signature = (text: string) => createHmac('sha256', SIGNING_KEY).update(text).digest('base64url');

function readToken(token = ''): { sub: string; session_id: string } | null {
  const [head, claims, signed] = token.split('.');
  if (!claims || signature(`${head}.${claims}`) !== signed) return null;
  const read = JSON.parse(Buffer.from(claims, 'base64url').toString());
  return read.exp > Date.now() / 1000 ? read : null;
}

const describe = ({ id, email, details, created_at }: User) => ({
  id,
  email,
  created_at,
  aud: 'authenticated',
  role: 'authenticated',
  is_anonymous: false,
  user_metadata: details,
  app_metadata: { provider: details.provider ?? 'email', providers: [details.provider ?? 'email'] },
  identities: [],
});

export type StandIn = {
  url: string;
  db: PGlite;
  /** Everything answers with an error while this is true, as if the project were paused. */
  down: boolean;
  close: () => Promise<void>;
};

export async function startStandIn(port = 0): Promise<StandIn> {
  const db = await standInDatabase();
  const codes = new Map<string, { user: User; challenge: string }>();
  const sessions = new Map<string, { user: string; session: string }>();

  const oneUser = async (column: 'id' | 'email', value: string) =>
    (await db.query<User & { password: string }>(`select * from auth.users where ${column} = $1`, [value])).rows[0];

  async function addUser(email: string, password: string | null, details: Record<string, string>) {
    await db.query('insert into auth.users (email, password, details) values ($1, $2, $3) on conflict do nothing', [
      email,
      password,
      JSON.stringify(details),
    ]);
    return oneUser('email', email);
  }

  function openSession(user: User, session: string = randomBytes(8).toString('hex')) {
    const expires_at = Math.floor(Date.now() / 1000) + HOUR;
    const claims = { sub: user.id, email: user.email, role: 'authenticated', aud: 'authenticated', session_id: session, exp: expires_at };
    const unsigned = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(claims)}`;
    const refresh_token = randomBytes(12).toString('hex');
    sessions.set(refresh_token, { user: user.id, session });
    return {
      access_token: `${unsigned}.${signature(unsigned)}`,
      token_type: 'bearer',
      expires_in: HOUR,
      expires_at,
      refresh_token,
      user: describe(user),
    };
  }

  async function auth(request: IncomingMessage, path: string, url: URL, body: Record<string, string>): Promise<Answer> {
    const bearer = readToken(request.headers.authorization?.replace('Bearer ', ''));

    if (path === '/authorize') return { headers: { 'content-type': 'text/html' }, body: pretendGoogle(url) };
    if (path === '/pretend-google') {
      const back = new URL(url.searchParams.get('back') ?? '');
      const email = url.searchParams.get('email');
      if (email) {
        const user = await addUser(email, null, { provider: 'google', full_name: url.searchParams.get('name') ?? '' });
        const code = randomBytes(8).toString('hex');
        codes.set(code, { user, challenge: url.searchParams.get('challenge') ?? '' });
        back.searchParams.set('code', code);
      } else back.searchParams.set('error', 'access_denied');
      return { status: 302, headers: { location: back.href } };
    }

    if (path === '/token') {
      const grant = url.searchParams.get('grant_type');
      if (grant === 'pkce') {
        const kept = codes.get(body.auth_code);
        codes.delete(body.auth_code);
        const challenge = createHash('sha256').update(body.code_verifier).digest('base64url');
        if (kept?.challenge !== challenge) return { status: 400, body: { error_code: 'bad_code_verifier', msg: 'Bad code' } };
        return { body: openSession(kept.user) };
      }
      if (grant === 'refresh_token') {
        const kept = sessions.get(body.refresh_token);
        const user = kept && (await oneUser('id', kept.user));
        if (!user) return { status: 400, body: { error_code: 'refresh_token_not_found', msg: 'Gone' } };
        return { body: openSession(user, kept.session) };
      }
      const user = await oneUser('email', body.email);
      if (!user || user.password !== body.password) {
        return { status: 400, body: { error_code: 'invalid_credentials', msg: 'Invalid login credentials' } };
      }
      return { body: openSession(user) };
    }

    if (path === '/signup') return { body: openSession(await addUser(body.email, body.password, {})) };
    if (path === '/recover') return { body: {} };
    if (path === '/user') {
      const user = bearer && (await oneUser('id', bearer.sub));
      if (!user) return { status: 403, body: { error_code: 'user_not_found', msg: 'No such user' } };
      if (request.method === 'PUT') await db.query('update auth.users set password = $1 where id = $2', [body.password, user.id]);
      return { body: describe(user) };
    }
    if (path === '/logout' && bearer) {
      const everywhere = url.searchParams.get('scope') === 'global';
      sessions.forEach(({ user, session }, token) => {
        if (user === bearer.sub && (everywhere || session === bearer.session_id)) sessions.delete(token);
      });
      return { status: 204 };
    }
    if (path.startsWith('/admin/users/')) {
      if (request.headers.apikey !== SECRET_KEY) return { status: 401, body: { msg: 'Not allowed' } };
      const user = await oneUser('id', path.slice('/admin/users/'.length));
      if (!user) return { status: 404, body: { error_code: 'user_not_found', msg: 'No such user' } };
      if (request.method === 'DELETE') await db.query('delete from auth.users where id = $1', [user.id]);
      return { body: describe(user) };
    }
    return { status: 404, body: { msg: `The stand-in has no ${path}` } };
  }

  /** Understands `select`, `order`, `offset`, `limit`, `column=eq.x` and `column=gte.x`, whole-row writes and functions. */
  async function rest(request: IncomingMessage, path: string, url: URL, body: Record<string, unknown>): Promise<Answer> {
    const claims = readToken(request.headers.authorization?.replace('Bearer ', ''));
    const role: Role = claims ? 'authenticated' : request.headers.apikey === SECRET_KEY ? 'service_role' : 'anon';
    const name = (text: string) => `"${text.replaceAll('"', '')}"`;

    return as(db, role, claims?.sub ?? null, async (tx) => {
      if (path.startsWith('/rpc/')) {
        const names = Object.keys(body);
        const call = names.map((argument, index) => `${name(argument)} => $${index + 1}`).join(', ');
        const values = names.map((argument) => JSON.stringify(body[argument]));
        return { body: (await tx.query(`select * from public.${name(path.slice(5))}(${call})`, values)).rows };
      }

      const table = `public.${name(path.slice(1))}`;
      if (request.method === 'POST') {
        const columns = Object.keys(body);
        const updates = columns.map((column) => `${name(column)} = excluded.${name(column)}`).join(', ');
        const slots = columns.map((_, index) => `$${index + 1}`).join(', ');
        await tx.query(
          `insert into ${table} (${columns.map(name).join(', ')}) values (${slots}) on conflict (id) do update set ${updates}`,
          Object.values(body),
        );
        return { status: 201 };
      }

      const values: string[] = [];
      const tests: string[] = [];
      for (const [column, test] of url.searchParams) {
        const [, operator, value] = /^(eq|gte)\.(.*)$/.exec(test) ?? [];
        if (!operator) continue;
        values.push(value);
        tests.push(`${name(column)} ${operator === 'eq' ? '=' : '>='} $${values.length}`);
      }
      const columns = (url.searchParams.get('select') ?? '*').split(',').map((column) => (column === '*' ? '*' : name(column)));
      const order = url.searchParams.get('order')?.split(',').map((column) => name(column.split('.')[0]));
      const { rows } = await tx.query(
        `select ${columns.join(', ')} from ${table}
         ${tests.length ? `where ${tests.join(' and ')}` : ''} ${order ? `order by ${order.join(', ')}` : ''}
         limit ${Number(url.searchParams.get('limit') ?? 1000)} offset ${Number(url.searchParams.get('offset') ?? 0)}`,
        values,
      );
      return { body: rows };
    }).catch((error: { code?: string; message: string }) => ({
      status: error.code === '42501' ? 403 : 400,
      body: { code: error.code, message: error.message },
    }));
  }

  const standIn: StandIn = { url: '', db, down: false, close: () => new Promise((done) => server.close(() => done())) };

  async function answer(request: IncomingMessage): Promise<Answer> {
    const url = new URL(request.url ?? '/', standIn.url);
    if (url.pathname === '/stand-in/down') {
      standIn.down = url.searchParams.get('now') === 'true';
      return { status: 204 };
    }
    if (standIn.down && request.method !== 'OPTIONS') return { status: 503, body: { message: 'Paused' } };
    if (request.method === 'OPTIONS') return { status: 204 };
    const chunks: Buffer[] = [];
    for await (const chunk of request) chunks.push(chunk as Buffer);
    const body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString()) : {};
    if (url.pathname.startsWith('/auth/v1')) return auth(request, url.pathname.slice(8), url, body);
    if (url.pathname.startsWith('/rest/v1')) return rest(request, url.pathname.slice(8), url, body);
    return { status: 404 };
  }

  const server = createServer((request: IncomingMessage, response: ServerResponse) => {
    answer(request)
      .catch((error: Error): Answer => ({ status: 500, body: { message: error.message } }))
      .then(({ status = 200, body, headers }) => {
        response.writeHead(status, {
          'content-type': 'application/json',
          'access-control-allow-origin': '*',
          'access-control-allow-headers': '*, authorization, apikey, content-type, x-client-info, prefer, accept-profile, content-profile, x-supabase-api-version',
          'access-control-allow-methods': '*, DELETE, PUT, PATCH',
          ...headers,
        });
        response.end(typeof body === 'string' ? body : body === undefined ? undefined : JSON.stringify(body));
      });
  });

  await new Promise<void>((ready) => server.listen(port, ready));
  const address = server.address();
  standIn.url = `http://localhost:${typeof address === 'object' && address ? address.port : port}`;
  return standIn;
}

function pretendGoogle(url: URL): string {
  const field = (name: string, value: string) => `<input type="hidden" name="${name}" value="${value.replaceAll('"', '&quot;')}">`;
  const kept =
    field('back', url.searchParams.get('redirect_to') ?? '') + field('challenge', url.searchParams.get('code_challenge') ?? '');
  return `<!doctype html><title>Pretend Google</title><h1>Pretend Google</h1>
    <form action="/auth/v1/pretend-google">${kept}
      <label>Email <input name="email"></label> <label>Name <input name="name"></label>
      <button>Allow</button>
    </form>
    <form action="/auth/v1/pretend-google">${kept}<button>Cancel</button></form>`;
}
