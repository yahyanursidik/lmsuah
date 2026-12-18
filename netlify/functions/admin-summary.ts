import type { Config } from '@netlify/functions';
import { sql } from 'drizzle-orm';
import { requireAuth, ForbiddenError } from './middleware/auth.js';
import { createHandler } from './middleware/handler.js';
import { canReadDrafts } from './utils/content-policy.js';
import { db } from './utils/db.js';
import { HttpError } from './utils/http-error.js';

export default createHandler(async request => {
  const session = await requireAuth(request);
  if (!canReadDrafts(session)) throw new ForbiddenError('Ringkasan hanya tersedia bagi pengelola.');
  if (request.method !== 'GET') throw new HttpError(405, 'Gunakan GET untuk membaca ringkasan.');
  const result = await db.execute(sql`
    select
      (select count(*)::int from programs) as programs,
      (select count(*)::int from lessons) as lessons,
      (select count(*)::int from venues where status='active') as venues,
      (select count(*)::int from schedules) as schedules,
      (select count(*)::int from programs where status='draft') as "programDraftCount",
      (select count(*)::int from lessons where status='draft') as "lessonDraftCount",
      coalesce((select json_agg(p) from (
        select id, title from programs where status='draft' order by updated_at desc, id limit 3
      ) p),'[]'::json) as "draftPrograms",
      coalesce((select json_agg(l) from (
        select id, title, program_id as "programId" from lessons where status='draft' order by updated_at desc, id limit 3
      ) l),'[]'::json) as "draftLessons"
  `);
  return { id: 'summary', ...result.rows[0] };
});

export const config: Config = { path: '/api/admin/summary' };
