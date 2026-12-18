import type { Config } from '@netlify/functions';
import { createHandler } from './middleware/handler.js';
import { HttpError } from './utils/http-error.js';
import { requireAuth, ForbiddenError } from './middleware/auth.js';
import { db } from './utils/db.js';
import { profiles, user } from './db/schema/index.js';
import { getUserPermissions } from './utils/permissions.js';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { validateBody } from './utils/validation.js';

const profileUpdateSchema = z.object({
  name: z.string().trim().min(2).max(150).optional(),
  avatarUrl: z.string().url().max(2048).regex(/^https?:\/\//i).nullable().optional(),
}).strict().refine(update => update.name !== undefined || update.avatarUrl !== undefined, 'Isi nama atau foto profil.');

const profileHandler = async (request: Request) => {
  const session = await requireAuth(request);

  if (request.method === 'GET') {
    // Ambil profile
    const [profile] = await db
      .select()
      .from(profiles)
      .where(eq(profiles.authUserId, session.userId))
      .limit(1);

    const permissions = await getUserPermissions(session.userId);

    return {
      profile,
      roles: session.roles,
      permissions,
    };
  }

  if (request.method === 'PUT') {
    if (session.isDevelopmentDemo || session.roles.every(role => role === 'guest')) {
      throw new ForbiddenError('Gunakan akun peserta untuk mengubah profil.');
    }
    const body = await validateBody(request, profileUpdateSchema);
    const [account] = await db.select({ name: user.name, email: user.email }).from(user)
      .where(eq(user.id, session.userId)).limit(1);
    if (!account) throw new HttpError(404, 'Akun tidak ditemukan.');
    const now = new Date();
    const [, [updatedProfile]] = await db.batch([
      db.update(user).set({ name: body.name, image: body.avatarUrl, updatedAt: now }).where(eq(user.id, session.userId)),
      db.insert(profiles).values({
        authUserId: session.userId, email: account.email, name: body.name ?? account.name, avatarUrl: body.avatarUrl,
      }).onConflictDoUpdate({
        target: profiles.authUserId, set: { ...body, updatedAt: now },
      }).returning(),
    ]);

    return {
      message: 'Profil berhasil diperbarui',
      profile: updatedProfile,
    };
  }

  return new Response(JSON.stringify({ error: 'Method not allowed' }), {
    status: 405,
    headers: { 'Content-Type': 'application/json' },
  });
};

export default createHandler(profileHandler);

export const config: Config = {
  path: '/api/profile/me',
};
