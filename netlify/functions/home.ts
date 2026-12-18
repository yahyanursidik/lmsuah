import type { Config } from '@netlify/functions';
import type { HomeData } from '../../shared/home-data.js';
import { getUpcomingAgenda } from '../../shared/upcoming-agenda.js';
import { createHandler } from './middleware/handler.js';
import { db } from './utils/db.js';
import { homeAgendaQuery, homeProgramQuery, homeSettingsQuery, homeVenueQuery } from './utils/home-data-queries.js';
import { HttpError } from './utils/http-error.js';
import { createSuccessResponse } from './utils/response.js';

const publicDefaults = {
  siteName: 'Portal Kajian UAH',
  supportEmail: '',
  allowRegistration: true,
  maintenanceMode: false,
  showPublicSchedule: true,
};

function missingSettingsTable(error: unknown): boolean {
  const reason = error as { code?: string; message?: string; cause?: unknown } | null;
  return Boolean(reason && (reason.code === '42P01' && reason.message?.includes('system_settings')
    || reason.cause && missingSettingsTable(reason.cause)));
}

export default createHandler(async request => {
  if (request.method !== 'GET') throw new HttpError(405, 'Gunakan GET untuk membaca beranda.');

  const start = performance.now();
  const now = new Date();
  let data: HomeData;
  try {
    const [[settings], programs, agenda, venues] = await db.batch([
      homeSettingsQuery(), homeProgramQuery(), homeAgendaQuery(now, true), homeVenueQuery(),
    ]);
    data = {
      settings: settings ? { ...settings, supportEmail: settings.supportEmail ?? '' } : publicDefaults,
      programs,
      agenda: settings?.showPublicSchedule === false ? [] : getUpcomingAgenda(agenda, now).slice(0, 2),
      venues,
    };
  } catch (error) {
    if (!missingSettingsTable(error)) throw error;
    const [programs, agenda, venues] = await db.batch([homeProgramQuery(), homeAgendaQuery(now), homeVenueQuery()]);
    data = { settings: publicDefaults, programs, agenda: getUpcomingAgenda(agenda, now).slice(0, 2), venues };
  }

  return Response.json(createSuccessResponse(data), {
    headers: {
      'Cache-Control': 'private, no-store',
      'Server-Timing': 'home;dur=' + (performance.now() - start).toFixed(1),
    },
  });
});

export const config: Config = { path: '/api/home' };
