// @vitest-environment node
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import type { Context } from '@netlify/functions';
import { isolatedHttpDatabase } from './helpers/neon-pglite';
import register from '../netlify/functions/auth-register';

const state = vi.hoisted(() => ({
  database: null as Awaited<ReturnType<typeof isolatedHttpDatabase>> | null,
}));

vi.mock('../netlify/functions/utils/db.js', () => ({
  db: new Proxy({}, {
    get: (_, key) => {
      const db = state.database!.db;
      const value = Reflect.get(db, key);
      return typeof value === 'function' ? value.bind(db) : value;
    },
  }),
}));
vi.mock('../netlify/functions/utils/logger.js', () => ({ logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn() } }));

beforeAll(async () => { state.database = await isolatedHttpDatabase(); }, 30000);
afterAll(async () => { await state.database?.client.close(); });

const submit = () => register(new Request('http://localhost/api/auth/register', {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ name: 'Peserta Uji', email: 'peserta@example.test', password: 'password-uji' }),
}), {} as Context);

it('membatalkan seluruh pendaftaran bila penyimpanan peran gagal dan mengizinkan percobaan ulang', async () => {
  const { client, intercept } = state.database!;
  await client.exec("INSERT INTO roles(id,name) VALUES ('participant','Participant') ON CONFLICT DO NOTHING");
  intercept.failStatement = text => text.includes('insert into "user_roles"');
  const first = await submit();
  expect(first.ok).toBe(false);
  intercept.failStatement = null;
  expect((await client.query('SELECT id FROM "user"')).rows).toHaveLength(0);
  const second = await submit();
  expect(second.status).toBe(200);
  expect((await client.query('SELECT role_id FROM user_roles')).rows).toEqual([{ role_id: 'participant' }]);
  await client.exec("INSERT INTO system_settings (id, allow_registration) VALUES ('general', false) ON CONFLICT(id) DO UPDATE SET allow_registration = false");
  expect((await submit()).status).toBe(403);
});
