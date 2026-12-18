import { sql } from 'drizzle-orm';
import { z } from 'zod';
import { pageSize } from '../../../shared/admin-directory.js';
import { db } from './db.js';
import { requireRole, type UserSession } from '../middleware/auth.js';
import { logMutationAudit, parseQueryParams } from './contentHelper.js';
import { validateDeletionId } from './deletion-policy.js';
import { HttpError } from './http-error.js';
import { validateBody } from './validation.js';

const administrators = ['admin', 'administrator', 'super_administrator'];

export async function enrollmentDirectory(url: URL, actor: UserSession) {
  requireRole(actor, administrators);
  const { filters, page } = parseQueryParams(url, ['q', 'status', 'programId'], []);
  const { q = '', programId, status } = filters;
  if (programId && !z.string().uuid().safeParse(programId).success) throw new HttpError(400, 'ID program tidak valid.');
  const result = await db.execute(sql`
    with directory as materialized (
      select e.id, e.user_id as "userId", e.program_id as "programId", p.title as "programTitle",
        e.status, e.enrolled_at as "enrolledAt", u.name as "userName", u.email as "userEmail"
      from enrollments e join "user" u on u.id=e.user_id join programs p on p.id=e.program_id
      ${programId ? sql`where e.program_id=${programId}::uuid` : sql``}
    ), filtered as (
      select * from directory where (${status || ''}='' or status=${status || ''})
        and (${q}='' or strpos(lower(concat_ws(' ', "userName", "userEmail", "programTitle",
          case status when 'active' then 'Aktif' when 'completed' then 'Selesai' when 'dropped' then 'Berhenti' end)), lower(${q}))>0)
    ), page_rows as (
      select * from filtered order by "enrolledAt" desc, id limit ${pageSize} offset ${(page - 1)*pageSize}
    )
    select (select count(*)::int from directory) as total, count(*)::int as matches,
      coalesce((select json_agg(d order by d."enrolledAt" desc,d.id) from page_rows d),'[]'::json) as items
    from filtered
  `);
  return result.rows[0];
}

export async function removeEnrollment(request: Request, actor: UserSession, id: string) {
  requireRole(actor, administrators);
  validateDeletionId(id);
  const { programId, userId, status } = await validateBody(request, z.object({
    programId: z.string().uuid(), userId: z.string().min(1), status: z.enum(['active', 'dropped']),
  }).strict());
  const [, result] = await db.batch([
    db.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`enrollment:${userId}:${programId}`},0))`),
    db.execute(sql`with target as (
      select id, user_id, program_id, status from enrollments where id=${id}::uuid for update
    ), removed as (
      delete from enrollments e using target t where e.id=t.id and t.user_id=${userId}
        and t.program_id=${programId}::uuid and t.status=${status}
        and not exists (select 1 from lessons l where l.program_id=t.program_id and (
          exists(select 1 from lesson_progress p where p.lesson_id=l.id and p.user_id=t.user_id)
          or exists(select 1 from quiz_attempts a join quizzes q on q.id=a.quiz_id where q.lesson_id=l.id and a.user_id=t.user_id)
          or exists(select 1 from user_notes n where n.lesson_id=l.id and n.user_id=t.user_id)
        )) returning e.id
    ) select user_id, program_id, status, (select id from removed) as deleted from target`),
  ]);
  const row = result.rows[0];
  if (!row) throw new HttpError(404, 'Pendaftaran sudah tidak ada. Segarkan daftar.');
  if (row.status === 'completed') throw new HttpError(409, 'Pendaftaran yang sudah selesai tidak dapat dihapus.');
  if (row.status !== status || row.user_id !== userId || row.program_id !== programId) {
    throw new HttpError(409, 'Pendaftaran berubah. Segarkan daftar sebelum menghapus.');
  }
  if (!row.deleted) throw new HttpError(409, 'Pendaftaran memiliki progres, catatan, atau percobaan kuis. Riwayat peserta tetap tersimpan.');
  logMutationAudit('DELETE', 'enrollments', id, actor.userId, { programId });
  return { id };
}
