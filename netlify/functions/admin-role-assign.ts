import type { Config } from '@netlify/functions';
import { createHandler } from './middleware/handler.js';
import { requireAuth, requirePermission, ForbiddenError } from './middleware/auth.js';
import { db } from './utils/db.js';
import { sql } from 'drizzle-orm';
import { HttpError } from './utils/http-error.js';
import { z } from 'zod';
import { validateBody } from './utils/validation.js';

const assignRoleSchema = z.object({
  targetUserId: z.string().min(1),
  roleId: z.string().min(1),
});

const adminRoleAssignHandler = async (request: Request) => {
  const session = await requireAuth(request);
  await requirePermission(session, 'role.assign');
  if (request.method !== 'POST') throw new HttpError(405, 'Gunakan POST untuk menambah peran.');

  const body = await validateBody(request, assignRoleSchema);

  // Mencegah penetapan role untuk diri sendiri (Self Privilege Escalation)
  if (body.targetUserId === session.userId) {
    throw new ForbiddenError('Pengguna tidak dapat menetapkan atau menguatkan role untuk dirinya sendiri');
  }

  if (body.roleId === 'super_administrator' && !session.roles.includes('super_administrator')) {
    throw new ForbiddenError('Hanya Super Admin yang dapat memberikan peran ini.');
  }
  const assignedBy = session.isDevelopmentDemo ? null : session.userId;
  // Older installations have no unique constraint on (user_id, role_id).
  const [, result] = await db.batch([
    db.execute(sql`select id from "user" where id = ${body.targetUserId} for update`),
    db.execute(sql`insert into user_roles (user_id, role_id, assigned_by)
      select u.id, r.id, ${assignedBy} from "user" u cross join roles r
      where u.id = ${body.targetUserId} and r.id = ${body.roleId}
      and not exists (select 1 from user_roles where user_id = u.id and role_id = r.id)
      on conflict do nothing returning role_id`),
  ]);
  if (!result.rows.length) throw new HttpError(409, 'Peran sudah dimiliki atau data berubah. Segarkan daftar pengguna.');

  return {
    message: 'Peran berhasil ditambahkan.',
    audit: {
      targetUserId: body.targetUserId,
      roleId: body.roleId,
      assignedBy: session.userId,
    },
  };
};

export default createHandler(adminRoleAssignHandler);

export const config: Config = {
  path: '/api/admin/roles/assign',
};
