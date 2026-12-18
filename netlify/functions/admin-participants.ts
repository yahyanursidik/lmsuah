import type { Config } from '@netlify/functions';
import { and, desc, eq, getTableColumns, sql } from 'drizzle-orm';
import { z } from 'zod';
import { createHandler } from './middleware/handler.js';
import { requireAuth, requirePermission, requireRole, ForbiddenError } from './middleware/auth.js';
import { logMutationAudit } from './utils/contentHelper.js';
import { canRemoveAccount } from '../../shared/admin-directory.js';
import { db } from './utils/db.js';
import { user, profiles, userRoles, account, enrollments, programs } from './db/schema/index.js';
import { validateBody } from './utils/validation.js';
import { HttpError } from './utils/http-error.js';
import { hashCredentialPassword } from './utils/password.js';
import {
  newParticipant, participantName, participantPhone, participantPassword, importBatchSize,
  type NewParticipant, type ImportSummary,
} from '../../shared/admin-participant.js';

const postSchema = z.discriminatedUnion('action', [
  newParticipant.extend({ action: z.literal('create') }),
  z.object({ action: z.literal('import'), participants: z.array(z.unknown()).min(1).max(importBatchSize) }),
]);

const putSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('reset-password'), userId: z.string().min(1), newPassword: participantPassword }),
  z.object({
    action: z.literal('update'), userId: z.string().min(1),
    name: participantName.optional(), phone: participantPhone.optional(),
  }).refine(data => data.name !== undefined || data.phone !== undefined, 'Tidak ada perubahan profil.'),
]);

async function createParticipant({ email, name, password, phone }: NewParticipant, assignedBy: string | null) {
  const [existing] = await db.select({ id: user.id }).from(user).where(eq(user.email, email)).limit(1);
  if (existing) throw new HttpError(409, 'Email sudah terdaftar.');
  const id = 'usr_' + crypto.randomUUID();
  const now = new Date();
  const passwordHash = await hashCredentialPassword(password);
  await db.batch([
    db.insert(user).values({ id, name, email, emailVerified: false, createdAt: now, updatedAt: now }),
    db.insert(account).values({ id: 'acc_' + id, accountId: id, providerId: 'credential', userId: id,
      password: passwordHash, createdAt: now, updatedAt: now }),
    db.insert(profiles).values({ authUserId: id, name, email, phone: phone || null }),
    db.insert(userRoles).values({ userId: id, roleId: 'participant', assignedBy }),
  ]);
  return { id, name, email, phone };
}

const adminParticipantsHandler = async (request: Request) => {
  const session = await requireAuth(request);
  await requirePermission(session, 'role.assign');
  const url = new URL(request.url);
  const targetId = url.searchParams.get('id');
  if (request.method === 'DELETE') {
    requireRole(session, ['admin', 'administrator', 'super_administrator']);
    const { userId, email } = await validateBody(request, z.object({
      userId: z.string().min(1), email: z.string().trim().min(1),
    }).strict());
    if (userId === session.userId) throw new ForbiddenError('Anda tidak dapat menghapus akun sendiri.');

    // Lock the parent before checking roles so a simultaneous assignment cannot be erased.
    const [target, result] = await db.batch([
      db.execute(sql`select id, email from "user" where id=${userId} for update`),
      db.execute(sql`with candidate as materialized (
        select u.id, array(select role_id from user_roles where user_id=u.id) as roles,
          exists(select 1 from enrollments where user_id=u.id) as enrolled,
          exists(select 1 from privacy_consents where user_id=u.id)
            or exists(select 1 from lesson_progress where user_id=u.id)
            or exists(select 1 from quiz_attempts where user_id=u.id)
            or exists(select 1 from user_notes where user_id=u.id)
            or exists(select 1 from bookmarks where user_id=u.id) as history
        from "user" u where u.id=${userId} and u.email=${email}
      ), eligible as (
        select id from candidate where roles <@ array['participant','guest']::text[] and not enrolled and not history
      ), removed_sessions as (delete from session where user_id in (select id from eligible)),
      removed_accounts as (delete from account where user_id in (select id from eligible)),
      removed_roles as (delete from user_roles where user_id in (select id from eligible)),
      removed_profiles as (delete from profiles where auth_user_id in (select id from eligible)),
      removed as (delete from "user" where id in (select id from eligible) returning id)
      select roles, enrolled, history, (select id from removed) as deleted from candidate`),
    ]);
    if (!target.rows[0]) throw new HttpError(404, 'Akun tidak ditemukan. Segarkan daftar pengguna.');
    const row = result.rows[0];
    if (!row) throw new HttpError(409, 'Email akun berubah. Segarkan daftar dan periksa kembali akun ini.');
    if (!canRemoveAccount(row.roles as string[])) throw new ForbiddenError('Akun pengelola tidak dapat dihapus di sini.');
    if (row.enrolled) throw new HttpError(409, 'Akun masih memiliki pendaftaran. Periksa Data pendaftaran terlebih dahulu.');
    if (!row.deleted) throw new HttpError(409, 'Akun memiliki riwayat belajar, koleksi, atau persetujuan yang harus dipertahankan.');
    logMutationAudit('DELETE', 'participants', userId, session.userId, {});
    return { id: userId };
  }
  if (request.method === 'GET') {
    if (targetId) {
      const [participant] = await db.select({
        id: user.id, name: sql<string>`coalesce(${profiles.name}, ${user.name})`, email: user.email, phone: profiles.phone,
        avatarUrl: profiles.avatarUrl, createdAt: user.createdAt,
      }).from(user).leftJoin(profiles, eq(user.id, profiles.authUserId)).where(eq(user.id, targetId)).limit(1);
      if (!participant) throw new HttpError(404, 'Peserta tidak ditemukan.');
      const history = await db.select({ ...getTableColumns(enrollments), programTitle: programs.title })
        .from(enrollments).innerJoin(programs, eq(programs.id, enrollments.programId))
        .where(eq(enrollments.userId, targetId)).orderBy(desc(enrollments.enrolledAt));
      return { participant, enrollments: history };
    }
    const q = url.searchParams.get('q')?.trim().toLowerCase();
    const items = await db.select({
      id: profiles.authUserId, name: profiles.name, email: profiles.email, phone: profiles.phone,
      avatarUrl: profiles.avatarUrl, createdAt: profiles.createdAt, roleId: userRoles.roleId,
    }).from(profiles).leftJoin(userRoles, eq(profiles.authUserId, userRoles.userId));
    const participants = q ? items.filter(item =>
      [item.name, item.email, item.phone].some(value => value?.toLowerCase().includes(q))) : items;
    return { participants, total: participants.length };
  }

  if (request.method === 'POST') {
    const body = await validateBody(request, postSchema);
    const assignedBy = session.isDevelopmentDemo ? null : session.userId;
    if (body.action === 'create') {
      return { success: true, participant: await createParticipant(body, assignedBy) };
    }
    const summary: ImportSummary = { inserted: 0, failed: 0, errors: [] };
    for (const [index, row] of body.participants.entries()) {
      const parsed = newParticipant.safeParse(row);
      if (!parsed.success) {
        const email = typeof row === 'object' && row && 'email' in row && typeof row.email === 'string'
          ? row.email : 'Baris ' + (index + 1);
        summary.errors.push({ email, reason: 'Periksa nama, email, nomor telepon, dan kata sandi.' });
        continue;
      }
      try {
        await createParticipant(parsed.data, assignedBy);
        summary.inserted++;
      } catch (error) {
        summary.errors.push({ email: parsed.data.email, reason: error instanceof HttpError
          ? error.message : 'Data belum tersimpan. Coba lagi.' });
      }
    }
    summary.failed = summary.errors.length;
    return { success: !summary.failed, summary };
  }

  if (request.method === 'PUT') {
    const body = await validateBody(request, putSchema);
    const [target] = await db.select({ name: user.name, email: user.email })
      .from(user).where(eq(user.id, body.userId)).limit(1);
    if (!target) throw new HttpError(404, 'Pengguna tidak ditemukan.');
    if (!session.roles.includes('super_administrator')) {
      const [protectedRole] = await db.select().from(userRoles)
        .where(and(eq(userRoles.userId, body.userId), eq(userRoles.roleId, 'super_administrator'))).limit(1);
      if (protectedRole) throw new ForbiddenError('Hanya Super Admin yang dapat mengubah akun ini.');
    }

    const updatedAt = new Date();
    if (body.action === 'reset-password') {
      const password = await hashCredentialPassword(body.newPassword);
      const changed = await db.update(account).set({ password, updatedAt })
        .where(and(eq(account.userId, body.userId), eq(account.providerId, 'credential')))
        .returning({ id: account.id });
      if (!changed.length) throw new HttpError(409, 'Akun ini tidak menggunakan kata sandi lokal.');
    } else {
      const updates = {
        ...(body.name !== undefined && { name: body.name }),
        ...(body.phone !== undefined && { phone: body.phone || null }),
        updatedAt,
      };
      await db.batch([
        db.update(user).set({ name: body.name, updatedAt }).where(eq(user.id, body.userId)),
        db.insert(profiles).values({
          authUserId: body.userId, name: body.name ?? target.name, email: target.email, phone: body.phone || null,
        }).onConflictDoUpdate({ target: profiles.authUserId, set: updates }),
      ]);
    }
    return { success: true };
  }
  throw new HttpError(405, 'Metode tidak diizinkan.');
};

export default createHandler(adminParticipantsHandler);
export const config: Config = { path: '/api/admin/participants' };
