import type { ScheduleItem } from '../mock/publicData';
import { scheduleStreamUrl } from '../../shared/schedule-stream';

import { validAgendaDate } from '../../shared/upcoming-agenda';
export { agendaZones, agendaZone, validAgendaDate, validTime, getUpcomingAgenda } from '../../shared/upcoming-agenda';

const agendaDateLabel = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta', weekday: 'short', day: 'numeric', month: 'short',
});

export function formatAgendaDate(date: string) {
  const parsed = validAgendaDate(date);
  return parsed ? agendaDateLabel.format(parsed) : date;
}

export function getAgendaStream(schedule: { status?: ScheduleItem['status']; isLiveStream?: boolean | null; streamUrl?: string | null }) {
  return schedule.status === 'Dibatalkan' || schedule.status === 'Diundur' ? undefined : scheduleStreamUrl(schedule);
}

export const PUBLIC_SEARCH_LIMIT = 120;

export function catalogSearchPath(catalog: string, query: string) {
  const value = query.trim().slice(0, PUBLIC_SEARCH_LIMIT);
  return value ? `${catalog}?${new URLSearchParams({ q: value })}` : catalog;
}
