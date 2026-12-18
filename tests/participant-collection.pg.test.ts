// @vitest-environment node
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import type { Context } from '@netlify/functions';
import { isolatedHttpDatabase } from './helpers/neon-pglite';
import collection from '../netlify/functions/collection';
import profile from '../netlify/functions/profile';

const state = vi.hoisted(() => ({
  db: null as Awaited<ReturnType<typeof isolatedHttpDatabase>> | null,
  actor: { userId: 'nisa', roles: ['participant'], isDevelopmentDemo: false },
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


const program = 'aabbccdd-2100-4000-9001-111122223333';
const lesson = 'aabbccdd-3100-4000-9001-111122223333';
const draft = 'aabbccdd-3200-4000-9001-111122223333';
beforeAll(async () => {
  state.db = await isolatedHttpDatabase();
  await state.db.client.exec(`
    INSERT INTO "user"(id,name,email,email_verified,created_at,updated_at) VALUES
      ('nisa','Nisa','nisa@contoh.test',true,now(),now()),('salma','Salma','salma@contoh.test',true,now(),now());
    INSERT INTO programs(id,slug,title,status) VALUES ('${program}','tauhid','Kitab Tauhid','published');
    INSERT INTO lessons(id,program_id,slug,title,sequence,status) VALUES
      ('${lesson}','${program}','awal','Pertemuan Awal',1,'published'),
      ('${draft}','${program}','draf','Draf',2,'draft');
  `);
}, 30000);
afterAll(async () => { await state.db?.client.close(); });

function call(method: string, body?: object, path = 'collection') {
  const handler = path === 'profile/me' ? profile : collection;
  return handler(new Request('http://localhost/api/' + path, {
    method, headers: { 'content-type': 'application/json' }, body: body && JSON.stringify(body),
  }), {} as Context);
}
const list = async (kind: string) => (await (await call('GET', undefined, 'collection?kind=' + kind)).json()).data;
const save = (body: object) => call('POST', body);
const update = (body: object) => call('PUT', body, 'profile/me');

it('menolak koleksi dan perubahan profil pada akun tamu dan demo', async () => {
  for (const demo of [true, false]) {
    state.actor = { userId: 'nisa', roles: demo ? ['participant'] : ['guest'], isDevelopmentDemo: demo };
    expect((await call('GET', undefined, 'collection?kind=notes')).status).toBe(403);
    expect((await save({ action: 'add', lessonId: lesson, content: 'Draf' })).status).toBe(403);
    expect((await update({ name: 'Nama baru' })).status).toBe(403);
  }
  state.actor = { userId: 'nisa', roles: ['participant'], isDevelopmentDemo: false };
});

it('menjaga kepemilikan, detik video, dan versi catatan pada dua akun', async () => {
  const note = { action: 'add', lessonId: lesson, content: '  Catatan sendiri  ', timestampSeconds: 453 };
  expect((await save({ ...note, userId: 'salma' })).ok).toBe(false);
  expect((await save({ ...note, content: ' ' })).ok).toBe(false);
  expect((await save({ ...note, lessonId: draft })).status).toBe(404);
  expect((await save(note)).status).toBe(200);
  const { items: [entry], total } = await list('notes');
  expect(total).toBe(1);
  expect(entry).toMatchObject({ content: 'Catatan sendiri', timestampSeconds: 453, userId: 'nisa' });
  const edit = { action: 'edit', content: 'Versi baru', updatedAt: entry.updatedAt, id: entry.id };
  state.actor.userId = 'salma';
  expect((await list('notes')).items).toHaveLength(0);
  expect((await save(edit)).status).toBe(409);
  state.actor.userId = 'nisa';
  expect((await save(edit)).status).toBe(200);
  expect((await save({ ...edit, content: 'Dari tab lama' })).status).toBe(409);
  const [current] = (await list('notes')).items;
  expect(current.content).toBe('Versi baru');
  const remove = { action: 'remove', id: entry.id, updatedAt: current.updatedAt };
  state.actor.userId = 'salma';
  expect((await save(remove)).status).toBe(409);
  state.actor.userId = 'nisa';
  expect((await save(remove)).ok).toBe(true);
  expect((await list('notes')).total).toBe(0);
});

it('menyimpan penanda satu kali per akun dan menyaring materi draf', async () => {
  const mark = { action: 'bookmark', resourceType: 'lesson', resourceId: lesson, saved: true };
  expect((await save({ ...mark, resourceId: draft })).status).toBe(404);
  expect((await save(mark)).ok).toBe(true);
  expect((await save(mark)).ok).toBe(true);
  expect((await save({ ...mark, resourceType: 'program', resourceId: program })).ok).toBe(true);
  expect((await list('bookmarks')).total).toBe(2);
  state.actor.userId = 'salma';
  expect((await list('bookmarks')).total).toBe(0);
  await save({ ...mark, saved: false });
  state.actor.userId = 'nisa';
  expect((await list('bookmarks')).total).toBe(2);
  expect((await save({ ...mark, saved: false })).ok).toBe(true);
  expect((await list('bookmarks')).total).toBe(1);
});

it('membuat profil yang belum ada dan menjaga perubahan nama tetap konsisten', async () => {
  expect((await update({ name: '  ' })).ok).toBe(false);
  expect((await update({ userId: 'salma', name: 'Peserta' })).ok).toBe(false);
  const response = await update({ name: '  Annisa  ' });
  expect(response.status).toBe(200);
  expect((await response.json()).data.profile).toMatchObject({ authUserId: 'nisa', name: 'Annisa', email: 'nisa@contoh.test' });
  expect((await update({ name: 'Annisa Sari' })).status).toBe(200);
  const { rows } = await state.db!.client.query('select u.name, p.name as profile from "user" u left join profiles p on u.id=p.auth_user_id order by u.id');
  expect(rows).toEqual([{ name: 'Annisa Sari', profile: 'Annisa Sari' }, { name: 'Salma', profile: null }]);
});
