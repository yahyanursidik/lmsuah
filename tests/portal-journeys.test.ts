import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { accessPath, returnPath } from '../src/lib/access-path';
import { agendaCalendar } from '../src/lib/agenda-calendar';
import { getUpcomingAgenda } from '../src/lib/public-home';
import { agendaTimeText } from '../src/lib/public-discovery';
import { readPreferences, savePreferences } from '../src/lib/learning-preferences';
import {
  addNote, getUserNotes, getUserBookmarks, isEnrolled, toggleBookmark,
  toggleEnrollment, toggleLessonCompletion, getSingleLessonProgress, updateNote,
} from '../src/lib/userStore';
import type { ScheduleItem } from '../src/mock/publicData';

describe('Tujuan setelah masuk', () => {
  it.each(['https://example.com/', '//example.com', '/login', '/programs/../login', '/admin/%2e%2e/evil', '/akun\\evil', '/dashboard\n'])('menolak tujuan %s', value => {
    expect(returnPath(value)).toBe('');
    expect(accessPath('/register', value)).toBe('/register');
  });

  it('mempertahankan parameter dan fragmen sepanjang alur masuk', () => {
    const path = '/belajar/katalog?q=fiqih%20shalat&halaman=3#topik';
    for (const page of ['/login', '/register', '/auth/complete'] as const) {
      const next = new URL(accessPath(page, path), 'https://example.test');
      expect(next.searchParams.get('redirect')).toBe(path);
    }
  });
});

describe('Jadwal dan kalender', () => {
  const url = 'https://example.test/schedules?agenda=a';
  const row: ScheduleItem = {
    id: 'a', title: 'Kajian, bab 1;\n' + 'ش'.repeat(60), date: '2028-01-01', day: 'Sabtu', speaker: 'Pengajar',
    startTime: '06:00', endTime: '09:30', venueId: 'v', type: 'Rutin', category: 'Fiqih', isLiveStream: false,
  };
  it('membuat agenda UTC, melipat baris UTF-8, dan mengamankan tanda baca', () => {
    const file = agendaCalendar(row, 'Masjid, Bandung', url)!;
    expect(file).toContain('DTSTART:20271231T230000Z\r\nDTEND:20280101T023000Z');
    expect(file).toContain('LOCATION:Masjid\\, Bandung');
    expect(file.replace(/\r\n /g, '')).toContain('SUMMARY:Kajian\\, bab 1\\;\\n' + 'ش'.repeat(60));
    expect(file.split('\r\n').every(line => new TextEncoder().encode(line).length <= 75)).toBe(true);
    expect(file.endsWith('END:VCALENDAR\r\n')).toBe(true);
  });

  it('memakai zona lokal yang sama untuk urutan, waktu selesai, tampilan dan unduhan', () => {
    const east = { ...row, id: 'b', timezone: 'Asia/Jayapura' };
    const middle = { ...row, id: 'c', timezone: 'Asia/Makassar' };
    const items = [row, east, middle];
    expect(getUpcomingAgenda(items, new Date('2027-12-31T20:00:00Z'))).toEqual([east, middle, row]);
    expect(getUpcomingAgenda(items, new Date('2028-01-01T00:30:00Z'))).toEqual([middle, row]);
    expect(agendaTimeText(east)).toBe('06:00 – 09:30 WIT');
    expect(agendaTimeText(middle)).toBe('06:00 – 09:30 WITA');
    expect(agendaCalendar(middle, undefined, url)).toContain('DTSTART:20271231T220000Z');
  });

  it.each([
    { status: 'Diundur' }, { status: 'Dibatalkan' }, { date: '2028-02-30' }, { startTime: '26:30' },
    { endTime: '05:00' }, { startTime: undefined }, { timezone: 'Unknown' },
  ] as Partial<ScheduleItem>[])('tidak mengekspor agenda tanpa jadwal pasti %o', change => {
    expect(agendaCalendar({ ...row, ...change }, undefined, url)).toBeUndefined();
  });
});

describe('Data per akun dalam browser', () => {
  const data = new Map<string, string>();
  beforeEach(() => {
    data.clear();
    vi.stubGlobal('localStorage', { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => data.set(k, v) });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('menolak perubahan pada catatan akun lain', () => {
    const note = addNote('a', 'lesson-1', 'isi', 90);
    expect(updateNote('b', note.id, 'baru')).toBe(false);
    expect(updateNote('a', note.id, '    ')).toBe(false);
    expect(updateNote('a', note.id, 'baru')).toBe(true);
    expect(getUserNotes('a')).toMatchObject([{ content: 'baru', lessonId: 'lesson-1', timestampSeconds: 90 }]);
    expect(getUserNotes('b')).toEqual([]);
  });

  it('memulai demo baru tanpa tautan dan progres dari katalog contoh yang sudah tidak tersedia', () => {
    const id = 'demo-peserta-1';
    expect(getUserBookmarks(id)).toEqual([]);
    expect(getUserNotes(id)).toEqual([]);
    expect(isEnrolled(id, 'kitab-tauhid')).toBe(false);
    expect(getSingleLessonProgress(id, 'les-lum-1')).toBeUndefined();
  });

  it('menampilkan kegagalan saat penyimpanan browser menolak perubahan demo', () => {
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => { throw new Error('Penuh'); } });
    expect(() => toggleEnrollment('demo-peserta-1', 'kajian')).toThrow(/ruang penyimpanan/);
    expect(() => toggleLessonCompletion('demo-peserta-1', 'pertemuan')).toThrow(/ruang penyimpanan/);
  });

  it('mempertahankan data demo lama saat peserta menulis data berikutnya', () => {
    const id = 'demo-peserta-1';
    toggleBookmark(id, 'program', 'prog-aqidah-lum-at');
    toggleEnrollment(id, 'kitab-tauhid');
    toggleEnrollment(id, 'syarah-kitab-at-tauhid-sample');
    toggleLessonCompletion(id, 'les-lum-1');
    expect(toggleBookmark(id, 'lesson', 'les-lum-2')).toBe(true);
    expect(getUserBookmarks(id)).toHaveLength(2);
    expect(toggleEnrollment(id, 'kitab-tauhid')).toBe(false);
    expect(isEnrolled(id, 'syarah-kitab-at-tauhid-sample')).toBe(true);
    toggleLessonCompletion(id, 'les-lum-2');
    expect(getSingleLessonProgress(id, 'les-lum-1')?.isCompleted).toBe(true);
  });

  it('memisahkan preferensi dan menangani data rusak atau penyimpanan ditolak', () => {
    const prefs = { scheduleReminder: false, progressReminder: true, autoplay: true };
    expect(savePreferences('a', prefs)).toBe(true);
    expect(readPreferences('a')).toEqual(prefs);
    expect(readPreferences('b').autoplay).toBe(false);
    data.set('uah_participant_preferences_a', '{"autoplay":"false"}');
    expect(readPreferences('a').autoplay).toBe(false);
    data.set('uah_participant_preferences_a', '{');
    expect(readPreferences('a').progressReminder).toBe(false);
    vi.stubGlobal('localStorage', { setItem() { throw new Error('blocked'); } });
    expect(savePreferences('a', prefs)).toBe(false);
    expect(() => addNote('a', 'l1', 'x')).toThrow(/penyimpanan/);
  });
});
