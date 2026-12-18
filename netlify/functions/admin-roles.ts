import type { Config } from '@netlify/functions';
import { sql } from 'drizzle-orm';
import { createHandler } from './middleware/handler.js';
import { requireAuth, requirePermission } from './middleware/auth.js';
import { db } from './utils/db.js';
import { roles } from './db/schema/index.js';
import { parseQueryParams } from './utils/contentHelper.js';
import { HttpError } from './utils/http-error.js';
import { pageSize, roleLabels } from '../../shared/admin-directory.js';

const adminRolesHandler = async (request: Request) => {
  const session = await requireAuth(request);
  await requirePermission(session, 'role.assign');
  if (request.method !== 'GET') throw new HttpError(405, 'Gunakan GET untuk melihat pengguna.');
  const { page, filters } = parseQueryParams(new URL(request.url), ['q', 'role'], []);
  const term = filters.q || '';
  const role = filters.role || '';

  const [allRoles, result] = await db.batch([db.select().from(roles), db.execute(sql`
    with membership as (
      select user_id, array_agg(distinct role_id order by role_id) as ids,
        string_agg(coalesce(${JSON.stringify(roleLabels)}::jsonb ->> role_id, role_id), ' ') as labels
      from user_roles group by user_id
    ), registrations as (
      select user_id, count(*)::int as n from enrollments group by user_id
    ), directory as materialized (
      select u.id as "userId", coalesce(p.name,u.name) as name, u.email, p.phone,
        u.created_at at time zone 'UTC' as "createdAt", coalesce(r.n,0) as "enrollmentCount",
        coalesce(m.ids, '{}'::text[]) as roles, m.labels
      from "user" u left join profiles p on p.auth_user_id=u.id
        left join membership m on m.user_id=u.id left join registrations r on r.user_id=u.id
    ), filtered as (
      select * from directory where (${role} = '' or ${role} = any(roles))
        and (${term} = '' or strpos(lower(concat_ws(' ',name,email,phone,labels)),lower(${term})) > 0)
    ), page_rows as (
      select * from filtered order by "createdAt" desc, "userId" limit ${pageSize} offset ${(page - 1) * pageSize}
    ), details as (
      select d."userId", d.name, d.email, d.phone, d."createdAt", d."enrollmentCount", d.roles,
        exists(select 1 from account a where a.user_id=d."userId" and a.provider_id='credential') as "hasPassword",
        (select max(s.created_at) at time zone 'UTC' from session s where s.user_id=d."userId") as "lastLoginAt"
      from page_rows d
    )
    select count(*)::int as total, (select count(*)::int from filtered) as matches,
      count(*) filter(where "enrollmentCount">0 or 'participant'=any(roles))::int as participants,
      count(*) filter(where roles && array['admin','administrator','super_administrator'])::int as admins,
      coalesce((select json_agg(d order by d."createdAt" desc,d."userId") from details d),'[]'::json) as "userRoles"
    from directory
  `)]);
  return {
    ...result.rows[0], viewerId: session.userId, isSuperAdmin: session.roles.includes('super_administrator'),
    canDeleteAccounts: session.roles.some(role => ['admin', 'administrator', 'super_administrator'].includes(role)),
    roles: allRoles,
  };
};

export default createHandler(adminRolesHandler);
export const config: Config = { path: '/api/admin/roles' };
