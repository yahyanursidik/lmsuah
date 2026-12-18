import { and, asc, desc, eq, gte, notInArray, sql } from 'drizzle-orm';
import { programPublications, programs, schedules, systemSettings, venues } from '../db/schema/index.js';
import { featureRequested } from './advanced-features.js';
import { db } from './db.js';
import { programReadColumns } from './program-columns.js';

export function homeSettingsQuery() {
  return db.select({
    siteName: systemSettings.siteName,
    supportEmail: systemSettings.supportEmail,
    allowRegistration: systemSettings.allowRegistration,
    maintenanceMode: systemSettings.maintenanceMode,
    showPublicSchedule: systemSettings.showPublicSchedule,
  }).from(systemSettings).where(eq(systemSettings.id, 'general')).limit(1);
}

export function homeVenueQuery() {
  return db.select({
    id: venues.id, name: venues.name, slug: venues.slug, city: venues.city, address: venues.address, image: venues.image,
  }).from(venues).where(eq(venues.status, 'active')).orderBy(asc(venues.name), asc(venues.id)).limit(3);
}

export function homeAgendaQuery(now: Date, publicOnly = false) {
  const todayWib = new Date(now.getTime() + 7 * 3600_000).toISOString().slice(0, 10);
  const publicAgenda = publicOnly ? sql`coalesce((select show_public_schedule from system_settings where id = 'general'), true)` : undefined;
  return db.select({
    id: schedules.id, title: schedules.title, date: schedules.date, status: schedules.status,
    startTime: schedules.startTime, endTime: schedules.endTime, timezone: schedules.timezone,
    isLiveStream: schedules.isLiveStream, streamUrl: schedules.streamUrl,
    venueId: schedules.venueId, venueName: venues.name,
  }).from(schedules)
    .leftJoin(venues, and(eq(schedules.venueId, venues.id), eq(venues.status, 'active')))
    .where(and(gte(schedules.date, todayWib), notInArray(schedules.status, ['Dibatalkan', 'Diundur']), publicAgenda));
}

export function homeProgramQuery() {
  const revisions = featureRequested('programRevisions');
  const columns = programReadColumns();
  const references = sql<string | null>`(select string_agg(ref.title, ', ' order by ref.series_order, ref.book_order, ref.title)
    from (
      select distinct on (b.title) b.title, s.sequence as series_order, sb.sequence as book_order
      from series s join series_books sb on sb.series_id = s.id join books b on b.id = sb.book_id
      where s.program_id = programs.id and s.status = 'published' and b.status = 'published'
      order by b.title, s.sequence, sb.sequence
    ) ref)`;

  function field(key: 'title' | 'category' | 'coverImage' | 'bookTitle', legacy: unknown) {
    return sql<string | null>`case when ${programPublications.programId} is null then ${legacy} else ${programPublications.snapshot}->'program'->>${key} end`;
  }
  const list = db.select({
    id: programs.id, title: revisions ? sql<string>`coalesce(${field('title', programs.title)}, ${programs.title})` : programs.title,
    category: revisions ? field('category', columns.category.getSQL()) : columns.category,
    coverImage: revisions ? field('coverImage', columns.coverImage.getSQL()) : columns.coverImage,
    bookTitle: revisions ? field('bookTitle', references) : references,
  }).from(programs);
  if (revisions) list.leftJoin(programPublications, eq(programPublications.programId, programs.id));
  return list.where(eq(programs.status, 'published')).orderBy(desc(programs.updatedAt), asc(programs.id)).limit(4);
}
