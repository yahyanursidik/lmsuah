// @vitest-environment node
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import type { Context } from '@netlify/functions';
import { isolatedHttpDatabase } from './helpers/neon-pglite';
import participants from '../netlify/functions/admin-participants';
import roles from '../netlify/functions/admin-roles';
import assign from '../netlify/functions/admin-role-assign';
import settings from '../netlify/functions/settings';
import enrollments from '../netlify/functions/enrollments';
import summary from '../netlify/functions/admin-summary';
import lessons from '../netlify/functions/lessons';
import schedules from '../netlify/functions/schedules';
import venues from '../netlify/functions/venues';
import home from '../netlify/functions/home';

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

it('menghapus satu akun kosong dan sesinya, serta melindungi diri sendiri, staf, dan akun yang berubah', async () => {
  const { client } = state.db!;
  const { participant } = (await (await call(participants, 'POST', { ...entry, action: 'create', email: 'hapus@example.test' })).json()).data;
  const target = { userId: participant.id, email: 'hapus@example.test' };
  await client.query("insert into session(id,expires_at,token,created_at,updated_at,user_id) values('uji',now(),'uji',now(),now(),$1)", [target.userId]);
  expect((await call(participants, 'DELETE', { userId: 'admin-test', email: 'admin@contoh.test' })).status).toBe(403);
  expect((await call(participants, 'DELETE', { ...target, email: 'lain@example.test' })).status).toBe(409);
  await client.query("insert into user_roles(user_id,role_id) values($1,'administrator')", [target.userId]);
  expect((await call(participants, 'DELETE', target)).status).toBe(403);
  await client.query("delete from user_roles where user_id=$1 and role_id='administrator'", [target.userId]);
  expect((await call(participants, 'DELETE', target)).status).toBe(200);
  expect((await call(participants, 'DELETE', target)).status).toBe(404);
  for (const [table, column] of [['"user"', 'id'], ['session', 'user_id'], ['account', 'user_id'], ['profiles', 'auth_user_id'], ['user_roles', 'user_id']]) {
    expect((await client.query('select 1 from ' + table + ' where ' + column + '=$1', [target.userId])).rows).toHaveLength(0);
  }
});

it('mencari di seluruh direktori, membatasi halaman, dan memisahkan penghapusan pendaftaran dari akun', async () => {
  const { client } = state.db!;
  await client.exec(`
    insert into "user"(id,name,email,email_verified,created_at,updated_at)
      select 'murid'||i,'Murid '||i,'murid'||i||'@example.test',false,now(),now() from generate_series(1,24) i;
    insert into programs(title,slug) values ('Program contoh','daftar');
    insert into user_roles(user_id,role_id) select id,'participant' from "user" where id like 'murid%';
    insert into enrollments(user_id,program_id) select u.id,p.id from "user" u, programs p where u.id like 'murid%' and p.slug='daftar';
  `);
  const users = (await (await call(roles, 'GET', undefined, 'admin/roles?q=murid&role=participant&_page=2')).json()).data;
  expect(users.matches).toBe(24);
  expect(users.userRoles).toHaveLength(4);
  const dir = (await (await call(enrollments, 'GET', undefined, 'enrollments?directory=1&q=Program%20contoh')).json()).data;
  expect(dir.items).toHaveLength(20);
  expect(dir.matches).toBe(24);
  const [one, two, three] = dir.items;
  const remove = (item: typeof one) => call(enrollments, 'DELETE',
    { userId: item.userId, programId: item.programId, status: item.status }, 'enrollments/' + item.id);
  expect((await call(participants, 'DELETE', { userId: one.userId, email: one.userEmail })).status).toBe(409);
  expect((await remove({ ...one, userId: two.userId })).status).toBe(409);
  await client.query("update enrollments set status='completed' where id=$1", [two.id]);
  expect((await remove(two)).status).toBe(409);
  await client.query("insert into lessons(program_id,title,slug,sequence) values($1,'Materi belajar','belajar',1)", [three.programId]);
  await client.query("insert into lesson_progress(user_id,lesson_id) select $1,id from lessons where slug='belajar'", [three.userId]);
  expect((await remove(three)).status).toBe(409);
  expect((await remove(one)).status).toBe(200);
  expect((await remove(one)).status).toBe(404);
  expect((await client.query('select 1 from "user" where id=$1', [one.userId])).rows).toHaveLength(1);
  expect((await client.query('select 1 from enrollments where program_id=$1', [one.programId])).rows).toHaveLength(23);
});

it('membatasi tiga draf terbaru dan menolak akses direktori, ringkasan serta hapus oleh peserta', async () => {
  await state.db!.client.exec("insert into programs(title,slug,status) select 'Draf '||i,'draf-'||i,'draft' from generate_series(1,5) i");
  const result = (await (await call(summary, 'GET', undefined, 'admin/summary')).json()).data;
  expect(result.draftPrograms).toHaveLength(3);
  expect(result.programDraftCount).toBeGreaterThanOrEqual(5);
  const actor = state.actor;
  try {
    state.actor = { userId: 'external', roles: ['participant'] };
    expect((await call(summary, 'GET', undefined, 'admin/summary')).status).toBe(403);
    expect((await call(enrollments, 'GET', undefined, 'enrollments?directory=1')).status).toBe(403);
    expect((await call(enrollments, 'DELETE', {}, 'enrollments/' + crypto.randomUUID())).status).toBe(403);
    expect((await call(participants, 'DELETE', { userId: 'admin-test', email: 'admin@contoh.test' })).status).toBe(403);
  } finally { state.actor = actor; }
});

it('menghapus kuis kosong beserta soal dan pilihan, menolak versi lama dan kuis yang pernah dimulai', async () => {
  const { client } = state.db!;
  await client.exec(`
    insert into programs(title,slug) values ('Uji kuis','ujikuis');
    insert into lessons(program_id,title,slug,sequence) select id, 'Uji kuis','ujikuis',1 from programs where slug='ujikuis';
    insert into quizzes(lesson_id,title) select id,'Tes' from lessons where slug='ujikuis';
    insert into questions(quiz_id,type,text) select id,'true_false','Contoh' from quizzes where title='Tes';
    insert into question_options(question_id,text,is_correct) select id,'Ya',true from questions where text='Contoh';
  `);
  const { id, lesson, stamp } = (await client.query<{ id: string; lesson: string; stamp: string }>(
    "select q.id, l.id as lesson, floor(extract(epoch from l.updated_at)*1000)::text as stamp from quizzes q join lessons l on l.id=q.lesson_id where l.slug='ujikuis'"
  )).rows[0];
  const remove = (revision: number) => call(lessons, 'PATCH',
    { removeQuizId: id, expectedUpdatedAt: new Date(revision).toISOString() }, 'lessons/' + lesson);
  expect((await remove(0)).status).toBe(409);
  await client.query("insert into quiz_attempts(quiz_id,user_id) values($1,'external')", [id]);
  expect((await remove(Number(stamp))).status).toBe(409);
  expect((await client.query("select 1 from question_options where text='Ya'")).rows).toHaveLength(1);
  await client.query("delete from quiz_attempts where quiz_id=$1", [id]);
  expect((await remove(Number(stamp))).status).toBe(200);
  expect((await client.query("select 1 from quizzes where id=$1", [id])).rows).toHaveLength(0);
  expect((await client.query("select 1 from question_options where text='Ya'")).rows).toHaveLength(0);
  expect((await client.query("select 1 from lessons where id=$1", [lesson])).rows).toHaveLength(1);
});

it('memilih dua agenda terdekat dan tiga lokasi aktif tanpa mengunduh deskripsi panjang', async () => {
  await state.db!.client.exec(`
    insert into venues(slug,name,city,address,description) select 'lokasi'||i,'Masjid '||i,'Bandung','Jalan',repeat('a',1000) from generate_series(1,5) i;
    insert into schedules(venue_id,title,speaker,day,date,start_time,status)
      select id, 'Agenda '||i,'Ustadz','Senin','2099-01-0'||i,'08:00',case when i=1 then 'Dibatalkan' else 'Rutin' end
      from venues,generate_series(1,4) i where slug='lokasi5';
  `);
  const preview = (await (await call(schedules, 'GET', undefined, 'schedules?preview=home')).json()).data;
  expect(preview.items.map((item: { title: string }) => item.title)).toEqual(['Agenda 2', 'Agenda 3']);
  expect(preview.items[0].venueName).toBe('Masjid 5');
  const places = (await (await call(venues, 'GET', undefined, 'venues?preview=home')).json()).data;
  expect(places.items).toHaveLength(3);
  expect(places.items[0]).not.toHaveProperty('description');
});

it('membaca beranda dalam satu batch dan menyembunyikan agenda saat akses publik ditutup', async () => {
  const { client, db } = state.db!;
  await client.exec(`
    insert into programs (title, slug, status, updated_at)
      select 'Program Publik ' || n, 'home-' || n, 'published', now() + n * interval '1 second' from generate_series(1, 5) n;
    insert into programs (title, slug, status, updated_at) values ('Program Rahasia', 'home-draft', 'draft', now() + interval '1 day');
    insert into series (program_id, title, slug, status, sequence)
      select id, 'Seri terbit', 'home-seri', 'published', 1 from programs where slug='home-5';
    insert into books (title, slug, status) values ('Rujukan publik', 'home-book', 'published'), ('Rujukan privat', 'home-private', 'draft');
    insert into series_books (series_id, book_id, sequence)
      select s.id, b.id, 1 from series s, books b where s.slug='home-seri' and b.slug in ('home-book','home-private');
    update system_settings set show_public_schedule=true where id='general';
  `);
  const batch = vi.spyOn(db, 'batch');
  try {
    const first = await call(home, 'GET', undefined, 'home');
    const result = (await first.json()).data;
    expect(first.status).toBe(200);
    expect(first.headers.get('Server-Timing')).toMatch(/^home;dur=\d/);
    expect(first.headers.get('Cache-Control')).toContain('no-store');
    expect(batch).toHaveBeenCalledTimes(1);
    expect(result.programs.map((item: { title: string }) => item.title)).toEqual([5, 4, 3, 2].map(n => 'Program Publik ' + n));
    expect(result.programs[0].bookTitle).toBe('Rujukan publik');
    expect(result.venues).toHaveLength(3);
    expect(result.agenda.map((item: { title: string }) => item.title)).toEqual(['Agenda 2', 'Agenda 3']);
    await client.exec("update system_settings set show_public_schedule=false where id='general'");
    const restricted = (await (await call(home, 'GET', undefined, 'home')).json()).data;
    expect(restricted.settings.showPublicSchedule).toBe(false);
    expect(restricted.agenda).toEqual([]);
    expect((await call(home, 'POST', {}, 'home')).status).toBe(405);
  } finally {
    batch.mockRestore();
  }
});
