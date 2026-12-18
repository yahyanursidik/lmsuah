import type { Config } from '@netlify/functions';
import { and, count, desc, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { bookmarks, userNotes } from './db/schema/index.js';
import { requireAuth, ForbiddenError } from './middleware/auth.js';
import { createHandler } from './middleware/handler.js';
import { parseQueryParams } from './utils/contentHelper.js';
import { db } from './utils/db.js';
import { HttpError } from './utils/http-error.js';
import { lessonReadScopeSql } from './utils/lesson-access.js';
import { validateBody } from './utils/validation.js';

const content = z.string().trim().min(1, 'Isi catatan terlebih dahulu.').max(8000, 'Catatan maksimal 8.000 karakter.');
const existing = { id: z.uuid(), updatedAt: z.iso.datetime({ offset: true }) };
const mutation = z.discriminatedUnion('action', [
  z.object({ action: z.literal('bookmark'), resourceType: z.enum(['program', 'lesson']), resourceId: z.uuid(), saved: z.boolean() }).strict(),
  z.object({ action: z.literal('add'), lessonId: z.uuid(), content, timestampSeconds: z.number().int().min(0).max(604800).nullish() }).strict(),
  z.object({ action: z.literal('edit'), ...existing, content }).strict(),
  z.object({ action: z.literal('remove'), ...existing }).strict(),
]);

export default createHandler(async request => {
  const session = await requireAuth(request);
  if (session.isDevelopmentDemo || session.roles.every(role => role === 'guest')) throw new ForbiddenError('Gunakan akun peserta untuk menyimpan koleksi.');
  const { userId } = session;
  if (request.method === 'GET') {
    const url = new URL(request.url);
    const { page, limit, offset } = parseQueryParams(url, [], []);
    const kind = url.searchParams.get('kind');
    if (kind !== 'notes' && kind !== 'bookmarks') throw new HttpError(400, 'Pilih catatan atau penanda.');
    const table = kind === 'notes' ? userNotes : bookmarks;
    const where = eq(table.userId, userId);
    const [items, totals] = await Promise.all([
      db.select().from(table).where(where).orderBy(desc(table.createdAt), desc(table.id)).limit(limit).offset(offset),
      db.select({ count: count() }).from(table).where(where),
    ]);
    return { items, total: totals[0]?.count ?? 0, page, limit };
  }
  if (request.method !== 'POST') throw new HttpError(405, 'Metode koleksi tidak didukung.');
  const body = await validateBody(request, mutation);

  if (body.action === 'bookmark') {
    const { resourceId, resourceType } = body;
    const same = and(eq(bookmarks.userId, userId), eq(bookmarks.resourceType, resourceType), eq(bookmarks.resourceId, resourceId));
    // Older schemas have no unique index. Serialize save/remove for one account and resource.
    const lock = db.execute(sql`select pg_advisory_xact_lock(hashtextextended(${'bookmark:' + userId + ':' + resourceType + ':' + resourceId}, 0))`);
    if (!body.saved) {
      await db.batch([lock, db.delete(bookmarks).where(same)]);
      return { saved: false };
    }
    const visible = resourceType === 'lesson' ? lessonReadScopeSql(resourceId)
      : sql`exists(select 1 from programs where id = ${resourceId}::uuid and status = 'published')`;
    const [, , saved] = await db.batch([
      lock,
      db.execute(sql`insert into bookmarks (user_id, resource_type, resource_id)
        select ${userId}, ${resourceType}, ${resourceId} where ${visible}
        and not exists (select 1 from bookmarks where ${same}) on conflict do nothing`),
      db.select().from(bookmarks).where(same).limit(1),
    ]);
    if (!saved[0]) throw new HttpError(404, 'Konten belum tersedia untuk disimpan.');
    return saved[0];
  }

  if (body.action === 'add') {
    const [, added] = await db.batch([
      db.execute(sql`select pg_advisory_xact_lock(hashtextextended('program:' || program_id::text, 0)) from lessons where id = ${body.lessonId}::uuid`),
      db.execute(sql`insert into user_notes (user_id, lesson_id, content, timestamp_seconds)
        select ${userId}, ${body.lessonId}::uuid, ${body.content}, ${body.timestampSeconds ?? null}::integer
        where ${lessonReadScopeSql(body.lessonId)} returning id`),
    ]);
    if (!added.rows[0]) throw new HttpError(404, 'Pertemuan sudah tidak tersedia.');
    return { id: added.rows[0].id };
  }

  // Keep personal notes editable even after the associated lesson is withdrawn.
  const where = and(eq(userNotes.id, body.id), eq(userNotes.userId, userId),
    sql`floor(extract(epoch from ${userNotes.updatedAt}) * 1000) = ${Date.parse(body.updatedAt)}`);
  const [changed] = body.action === 'remove'
    ? await db.delete(userNotes).where(where).returning({ id: userNotes.id })
    : await db.update(userNotes).set({ content: body.content, updatedAt: sql`greatest(clock_timestamp(), ${userNotes.updatedAt} + interval '1 millisecond')` }).where(where).returning({ id: userNotes.id });
  if (!changed) throw new HttpError(409, 'Catatan telah berubah atau dihapus. Muat ulang koleksi sebelum mencoba lagi.');
  return changed;
});

export const config: Config = { path: '/api/collection' };
