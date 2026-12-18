import type { Config } from '@netlify/functions';
import { isSafeStreamUrl, resolveStreamUrl } from '../../shared/schedule-stream.js';
import { createHandler } from './middleware/handler.js';
import { db } from './utils/db.js';
import { schedules, venues } from './db/schema/index.js';
import { eq, and, asc, desc, count, sql, gte, notInArray } from 'drizzle-orm';
import { getUpcomingAgenda } from '../../shared/upcoming-agenda.js';
import { z } from 'zod';
import { validateBody } from './utils/validation.js';
import { isPublicScheduleAllowed } from './utils/portal-policy.js';
import {
  getOptionalAuth,
  isGuest,
  parseQueryParams,
  requireContentCreateAccess,
  requireContentUpdateAccess,
  requireContentDeleteAccess,
  logMutationAudit,
  getDatabaseActorId,
} from './utils/contentHelper.js';
import { HttpError } from './utils/http-error.js';
import { validateDeletionId } from './utils/deletion-policy.js';

const ALLOWED_FILTERS = ['venueId', 'programId', 'status', 'category', 'type', 'day', 'date'];
const ALLOWED_SORTS = ['createdAt', 'updatedAt', 'date', 'startTime', 'title'];

const scheduleFields = z.object({
  programId: z.preprocess(value => value === '' ? null : value, z.string().uuid('Program terkait tidak valid').nullable().optional()),
  venueId: z.string().uuid('Pilih lokasi majelis yang valid'),
  title: z.string().trim().min(1, 'Judul kajian wajib diisi'),
  speaker: z.string().trim().min(1, 'Pemateri wajib diisi'),
  category: z.string().optional(),
  type: z.enum(['Rutin', 'Tematik', 'Special']),
  day: z.string().min(1),
  date: z.iso.date('Tanggal agenda tidak valid.'),
  startTime: z.union([z.literal(''), z.iso.time({ precision: -1 })]).optional(),
  endTime: z.union([z.literal(''), z.iso.time({ precision: -1 })]).optional(),
  timezone: z.string(),
  status: z.enum(['Rutin', 'Dibatalkan', 'Diundur', 'Pindah Lokasi']),
  statusReason: z.string().optional(),
  isLiveStream: z.boolean(),
  streamUrl: z.string().trim().refine(value => !value || isSafeStreamUrl(value), 'Gunakan tautan siaran HTTP atau HTTPS yang valid').optional(),
});

// Zod 4 also applies defaults inside partial objects. Only POST should fill omitted fields.
const scheduleSchema = scheduleFields.extend({
  type: scheduleFields.shape.type.default('Rutin'),
  timezone: scheduleFields.shape.timezone.default('Asia/Jakarta'),
  status: scheduleFields.shape.status.default('Rutin'),
  isLiveStream: scheduleFields.shape.isLiveStream.default(false),
});
const scheduleUpdateSchema = scheduleFields.partial();

function checkTimes(start?: string | null, end?: string | null) {
  if (end && (!start || end <= start)) throw new HttpError(400, 'Waktu selesai harus setelah waktu mulai pada hari yang sama.');
}

const schedulesHandler = async (request: Request) => {
  const url = new URL(request.url);
  const method = request.method.toUpperCase();
  const session = await getOptionalAuth(request);

  const pathParts = url.pathname.split('/').filter(Boolean);
  const resourceId = pathParts.length > 2 ? pathParts[2] : null;

  if (method === 'GET') {
    if (isGuest(session) && !(await isPublicScheduleAllowed())) {
      throw new HttpError(403, 'Masuk sebagai peserta untuk melihat jadwal kajian.');
    }
    if (resourceId) {
      const items = await db.select().from(schedules).where(eq(schedules.id, resourceId)).limit(1);
      const item = items[0];

      if (!item) {
        throw new HttpError(404, 'Jadwal tidak ditemukan');
      }

      return item;
    }

    if (url.searchParams.get('preview') === 'home') {
      const now = new Date();
      const todayWib = new Date(now.getTime() + 7 * 3600_000).toISOString().slice(0, 10);
      const rows = await db.select({
        id: schedules.id, title: schedules.title, date: schedules.date, status: schedules.status,
        startTime: schedules.startTime, endTime: schedules.endTime, timezone: schedules.timezone,
        isLiveStream: schedules.isLiveStream, streamUrl: schedules.streamUrl,
        venueId: schedules.venueId, venueName: venues.name,
      }).from(schedules).leftJoin(venues, and(eq(schedules.venueId, venues.id), eq(venues.status, 'active')))
        .where(and(gte(schedules.date, todayWib), notInArray(schedules.status, ['Dibatalkan', 'Diundur'])));
      const items = getUpcomingAgenda(rows, now).slice(0, 2);
      return { items, total: items.length, page: 1, limit: 2 };
    }
    const query = parseQueryParams(url, ALLOWED_FILTERS, ALLOWED_SORTS);

    const conditions = [];
    if (query.filters.venueId) {
      conditions.push(eq(schedules.venueId, query.filters.venueId));
    }
    if (query.filters.programId) {
      conditions.push(eq(schedules.programId, query.filters.programId));
    }
    if (query.filters.status) {
      conditions.push(eq(schedules.status, query.filters.status));
    }
    if (query.filters.category) {
      conditions.push(eq(schedules.category, query.filters.category));
    }
    if (query.filters.type) {
      conditions.push(eq(schedules.type, query.filters.type));
    }
    if (query.filters.day) {
      conditions.push(eq(schedules.day, query.filters.day));
    }
    if (query.filters.date) {
      conditions.push(sql`${schedules.date} ILIKE ${'%' + query.filters.date + '%'}`);
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    let orderByClause = asc(schedules.date);
    if (query.sortField === 'title') {
      orderByClause = query.sortOrder === 'asc' ? asc(schedules.title) : desc(schedules.title);
    } else if (query.sortField === 'startTime') {
      orderByClause = query.sortOrder === 'asc' ? asc(schedules.startTime) : desc(schedules.startTime);
    } else if (query.sortField === 'updatedAt') {
      orderByClause = query.sortOrder === 'asc' ? asc(schedules.updatedAt) : desc(schedules.updatedAt);
    } else if (query.sortField === 'createdAt') {
      orderByClause = query.sortOrder === 'asc' ? asc(schedules.createdAt) : desc(schedules.createdAt);
    }

    const [data, totalCount] = await Promise.all([
      db
        .select()
        .from(schedules)
        .where(whereClause)
        .orderBy(orderByClause)
        .limit(query.limit)
        .offset(query.offset),
      db
        .select({ count: count() })
        .from(schedules)
        .where(whereClause),
    ]);

    const total = totalCount[0]?.count || 0;

    return {
      items: data,
      total,
      page: query.page,
      limit: query.limit,
    };
  }

  if (method === 'POST') {
    const body = await validateBody(request, scheduleSchema);
    const authSession = requireContentCreateAccess(session);
    checkTimes(body.startTime, body.endTime);

    const [newSchedule] = await db
      .insert(schedules)
      .values({
        programId: body.programId,
        venueId: body.venueId,
        title: body.title,
        speaker: body.speaker,
        category: body.category,
        type: body.type,
        day: body.day,
        date: body.date,
        startTime: body.startTime,
        endTime: body.endTime,
        timezone: body.timezone || 'Asia/Jakarta',
        status: body.status,
        statusReason: body.statusReason,
        isLiveStream: body.isLiveStream,
        streamUrl: body.streamUrl || body.isLiveStream ? resolveStreamUrl(body.streamUrl) || '' : '',
        createdBy: getDatabaseActorId(authSession),
        updatedBy: getDatabaseActorId(authSession),
      })
      .returning();

    logMutationAudit('CREATE', 'schedules', newSchedule.id, authSession.userId, {
      title: newSchedule.title,
      status: newSchedule.status,
    });

    return newSchedule;
  }

  if (method === 'PATCH' || method === 'PUT') {
    if (!resourceId) {
      throw new HttpError(400, 'ID jadwal diperlukan untuk memperbarui');
    }

    const body = await validateBody(request, scheduleUpdateSchema);
    const existing = await db.select().from(schedules).where(eq(schedules.id, resourceId)).limit(1);

    if (!existing[0]) {
      throw new HttpError(404, 'Jadwal tidak ditemukan');
    }

    const authSession = requireContentUpdateAccess(session);
    if (body.startTime !== undefined || body.endTime !== undefined) {
      checkTimes(body.startTime ?? existing[0].startTime, body.endTime ?? existing[0].endTime);
    }

    const [updatedSchedule] = await db
      .update(schedules)
      .set({
        ...(body.programId !== undefined && { programId: body.programId }),
        ...(body.venueId && { venueId: body.venueId }),
        ...(body.title && { title: body.title }),
        ...(body.speaker && { speaker: body.speaker }),
        ...(body.category !== undefined && { category: body.category }),
        ...(body.type && { type: body.type }),
        ...(body.day && { day: body.day }),
        ...(body.date && { date: body.date }),
        ...(body.startTime !== undefined && { startTime: body.startTime }),
        ...(body.endTime !== undefined && { endTime: body.endTime }),
        ...(body.timezone && { timezone: body.timezone }),
        ...(body.status && { status: body.status }),
        ...(body.statusReason !== undefined && { statusReason: body.statusReason }),
        ...(body.isLiveStream !== undefined && { isLiveStream: body.isLiveStream }),
        ...((body.streamUrl !== undefined || body.isLiveStream === true) && { streamUrl: resolveStreamUrl(body.streamUrl ?? existing[0].streamUrl) || '' }),
        updatedBy: getDatabaseActorId(authSession),
        updatedAt: new Date(),
      })
      .where(eq(schedules.id, resourceId))
      .returning();

    logMutationAudit('UPDATE', 'schedules', resourceId, authSession.userId, {
      previousStatus: existing[0].status,
      newStatus: updatedSchedule.status,
      changes: body,
    });

    return updatedSchedule;
  }

  if (method === 'DELETE') {
    if (!resourceId) {
      throw new HttpError(400, 'ID jadwal diperlukan untuk menghapus');
    }

    const authSession = requireContentDeleteAccess(session);
    validateDeletionId(resourceId);
    const existing = await db.select().from(schedules).where(eq(schedules.id, resourceId)).limit(1);

    if (!existing[0]) {
      throw new HttpError(404, 'Jadwal tidak ditemukan');
    }

    await db.delete(schedules).where(eq(schedules.id, resourceId));

    logMutationAudit('DELETE', 'schedules', resourceId, authSession.userId, {
      deletedTitle: existing[0].title,
    });

    return { message: 'Jadwal berhasil dihapus', id: resourceId };
  }

  throw new HttpError(405, `Method ${method} tidak didukung`);
};

export default createHandler(schedulesHandler);

export const config: Config = {
  path: ['/api/schedules', '/api/schedules/*'],
};
