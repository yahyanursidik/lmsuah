import type { ScheduleItem } from '../mock/publicData';
import { agendaZone, validAgendaDate, validTime } from './public-home';

function calendarText(value: string) {
  return value.replace(/\\/g, '\\\\').replace(/\r\n?|\n/g, '\\n').replace(/[;,]/g, '\\$&');
}

function calendarTime(value: Date) {
  return value.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

// iCalendar lines are folded at 75 octets, without splitting UTF-8 characters.
function foldLine(line: string) {
  const encoder = new TextEncoder();
  let size = 0;
  let folded = '';
  for (const character of line) {
    const bytes = encoder.encode(character).length;
    if (size + bytes > 75) {
      folded += '\r\n ';
      size = 1;
    }
    folded += character;
    size += bytes;
  }
  return folded;
}

export function agendaCalendar(item: ScheduleItem, venue: string | undefined, publicUrl: string) {
  if (item.status === 'Dibatalkan' || item.status === 'Diundur' || !validAgendaDate(item.date)) return;
  if (!validTime(item.startTime) || (item.endTime && (!validTime(item.endTime) || item.endTime <= item.startTime))) return;
  const offset = agendaZone(item.timezone)?.offset;
  if (!offset) return;
  const time = (hour: string) => calendarTime(new Date(item.date + 'T' + hour + ':00' + offset));
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Kajian Abu Haidar//Jadwal//ID', 'BEGIN:VEVENT',
    'UID:' + calendarText(item.id) + '@' + new URL(publicUrl).hostname,
    'DTSTAMP:' + calendarTime(new Date()),
    'DTSTART:' + time(item.startTime),
    ...(item.endTime ? ['DTEND:' + time(item.endTime)] : []),
    'SUMMARY:' + calendarText(item.title),
    ...(venue ? ['LOCATION:' + calendarText(venue)] : []),
    'URL:' + publicUrl,
    'END:VEVENT', 'END:VCALENDAR', '',
  ].map(foldLine).join('\r\n');
}
