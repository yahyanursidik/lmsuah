// @vitest-environment node
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import type { Context } from '@netlify/functions';
import { isolatedHttpDatabase } from './helpers/neon-pglite';
import participants from '../netlify/functions/admin-participants';
import roles from '../netlify/functions/admin-roles';
import assign from '../netlify/functions/admin-role-assign';
import settings from '../netlify/functions/settings';

const state = vi.hoisted(() => ({
  db: null as Awaited<ReturnType<typeof isolatedHttpDatabase>> | null,
  actor: { userId: 'admin-test', roles: ['administrator'] },
}));
vi.mock('../netlify/functions/utils/db.js', () => ({ db: new Proxy({}, {
  get(_, key) {
    const db = state.db!.db;
    const value = Reflect.get(db, key);
    return typeof value === 'function' ? value.bind(db) : value;
  },
}) }));
vi.mock('../netlify/functions/utils/logger.js', () => ({ logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn() } }));
vi.mock('../netlify/functions/middleware/auth.js', async original => ({
  ...await original<typeof import('../netlify/functions/middleware/auth')>(), requireAuth: async () => state.actor,
}));

beforeAll(async () => {
  state.db = await isolatedHttpDatabase();
  await state.db.client.exec(
    "INSERT INTO roles(id,name) VALUES ('participant','Participant'),('administrator','Administrator'),('super_administrator','Super Admin');" +
    "INSERT INTO \"user\"(id,name,email,email_verified,created_at,updated_at) VALUES ('admin-test','Admin','admin@contoh.test',true,now(),now()),('external','Akun eksternal','ext@contoh.test',true,now(),now());" +
    "INSERT INTO account(id,account_id,provider_id,user_id,created_at,updated_at) VALUES ('sso','external','google','external',now(),now());"
  );
}, 30000);
afterAll(async () => { await state.db?.client.close(); });
const call = (handler: typeof participants, method: string, body?: object, path = 'admin/participants') =>
  handler(new Request('http://localhost/api/' + path, {
    method, headers: { 'content-type': 'application/json' }, body: body && JSON.stringify(body),
  }), {} as Context);
const entry = { name: ' Peserta Baru ', email: ' Baru@contoh.test ', phone: '08111111111', password: 'sandi-untuk-uji' };

it('membatalkan akun setengah jadi dan mengizinkan impor ulang tanpa membocorkan kata sandi', async () => {
  state.db!.intercept.failStatement = text => text.includes('insert into "user_roles"');
  const failed = await call(participants, 'POST', { ...entry, action: 'create' });
  expect(failed.ok).toBe(false);
  const imported = await call(participants, 'POST', {
    action: 'import', participants: [entry, { ...entry, email: 'baru@contoh.test' }, { name: 'Tanpa sandi', email: 'nomail@contoh.test' }],
  });
  const payload = await imported.json();
  expect(payload.data.summary).toMatchObject({ inserted: 1, failed: 2 });
  expect(JSON.stringify(payload)).not.toContain(entry.password);
  const directory = (await (await call(roles, 'GET')).json()).data;
  expect(directory.userRoles.find((item: { email: string }) => item.email === 'baru@contoh.test'))
    .toMatchObject({ name: 'Peserta Baru', hasPassword: true, phone: entry.phone, roles: ['participant'] });
});

it('menjaga nama login, profil, dan judul riwayat program konsisten tanpa menghapus telepon', async () => {
  const { client } = state.db!;
  const { participant } = (await (await call(participants, 'POST', { ...entry, email: 'ubah@contoh.test', action: 'create' })).json()).data;
  await client.query("INSERT INTO programs(title,slug) VALUES ('Fiqih','fiqih')");
  await client.query("INSERT INTO enrollments(user_id,program_id) SELECT $1,id FROM programs WHERE slug='fiqih'", [participant.id]);
  const body = { action: 'update', userId: participant.id, name: 'Nama Terbaru' };
  expect((await call(participants, 'PUT', body)).status).toBe(200);
  expect((await client.query('SELECT name FROM "user" WHERE id=$1', [participant.id])).rows).toEqual([{ name: body.name }]);
  const detail = await call(participants, 'GET', undefined, 'admin/participants?id=' + participant.id);
  expect((await detail.json()).data).toMatchObject({
    participant: { phone: entry.phone, name: body.name }, enrollments: [{ programTitle: 'Fiqih' }],
  });
  expect((await call(participants, 'PUT', { ...body, userId: 'missing' })).status).toBe(404);
  expect((await call(participants, 'PUT', { ...body, phone: '' })).status).toBe(200);
  expect((await client.query('SELECT phone FROM profiles WHERE auth_user_id=$1', [participant.id])).rows).toEqual([{ phone: null }]);
});

it('tidak mengganti sandi akun eksternal dan hanya mengubah kredensial lokal', async () => {
  const reset = { action: 'reset-password', userId: 'external', newPassword: 'kata-sandi-baru' };
  expect((await call(participants, 'PUT', reset)).status).toBe(409);
  const { client } = state.db!;
  await client.exec("INSERT INTO account(id,account_id,provider_id,user_id,created_at,updated_at) VALUES ('local','external','credential','external',now(),now())");
  expect((await call(participants, 'PUT', reset)).status).toBe(200);
  expect((await client.query('SELECT id,password FROM account WHERE user_id=$1 ORDER BY id', ['external'])).rows)
    .toEqual([{ id: 'local', password: expect.any(String) }, { id: 'sso', password: null }]);
});

it('menolak peran ganda, perubahan akses sendiri, dan pemberian Super Admin oleh admin biasa', async () => {
  const add = (targetUserId: string, roleId: string) => call(assign, 'POST', { targetUserId, roleId });
  expect((await add('admin-test', 'participant')).status).toBe(403);
  expect((await add('external', 'super_administrator')).status).toBe(403);
  expect((await add('external', 'participant')).status).toBe(200);
  expect((await add('external', 'participant')).status).toBe(409);
});

it('menolak penyimpanan pengaturan lama jika ada perubahan admin lain', async () => {
  const initial = (await (await call(settings, 'GET')).json()).data;
  const current = (await (await call(settings, 'PATCH', { ...initial, siteName: 'Portal Uji' })).json()).data;
  await state.db!.client.exec("UPDATE system_settings SET updated_at=updated_at+interval '1 minute', site_name='Perubahan lain'");
  expect((await call(settings, 'PATCH', { ...current, siteName: 'Draf Lama' })).status).toBe(409);
  expect((await (await call(settings, 'GET')).json()).data.siteName).toBe('Perubahan lain');
});
