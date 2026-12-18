import type { ScheduleItem } from '../mock/publicData';
import { scheduleStreamUrl } from '../../shared/schedule-stream';

export const agendaZones = [
  { id: 'Asia/Jakarta', label: 'WIB', offset: '+07:00' },
  { id: 'Asia/Makassar', label: 'WITA', offset: '+08:00' },
  { id: 'Asia/Jayapura', label: 'WIT', offset: '+09:00' },
] as const;

export function agendaZone(timezone?: string) {
  return agendaZones.find(zone => zone.id === (timezone || 'Asia/Jakarta'));
}
const agendaDateLabel = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta', weekday: 'short', day: 'numeric', month: 'short',
});

export function validAgendaDate(date: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return undefined;
  const parsed = new Date(`${date}T00:00:00Z`);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) return undefined;
  return parsed;
}

export function validTime(time?: string): time is string {
  return !!time && /^([01]\d|2[0-3]):[0-5]\d$/.test(time);
}

export function getUpcomingAgenda<T extends Pick<ScheduleItem, 'id' | 'date' | 'status' | 'startTime' | 'endTime' | 'timezone'>>(schedules: readonly T[], now = new Date()) {
  const upcoming: { item: T; start: number }[] = [];
  for (const item of schedules) {
    if (!validAgendaDate(item.date) || item.status === 'Dibatalkan' || item.status === 'Diundur') continue;
    const offset = agendaZone(item.timezone)?.offset ?? agendaZones[0].offset;
    const instant = (time?: string) => Date.parse(item.date + 'T' + (validTime(time) ? time : '24:00') + ':00' + offset);
    if (instant(item.endTime) > now.getTime()) upcoming.push({ item, start: instant(item.startTime) });
  }
  return upcoming.sort((a, b) => a.start - b.start || a.item.date.localeCompare(b.item.date) || a.item.id.localeCompare(b.item.id)).map(entry => entry.item);
}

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
