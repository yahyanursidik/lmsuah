import { eq } from 'drizzle-orm';
import { db } from './db.js';
import { systemSettings } from '../db/schema/index.js';

async function readPolicy(field: 'allowRegistration' | 'showPublicSchedule'): Promise<boolean> {
  try {
    const [settings] = await db.select({ [field]: systemSettings[field] })
      .from(systemSettings).where(eq(systemSettings.id, 'general')).limit(1);
    return settings?.[field] ?? true;
  } catch (error) {
    const isMissingTable = (cause: unknown): boolean => {
      const entry = cause as { code?: string; cause?: unknown } | null;
      return entry?.code === '42P01' || Boolean(entry?.cause && isMissingTable(entry.cause));
    };
    if (isMissingTable(error)) return true;
    throw error;
  }
}

export const isSelfRegistrationAllowed = () => readPolicy('allowRegistration');
export const isPublicScheduleAllowed = () => readPolicy('showPublicSchedule');
