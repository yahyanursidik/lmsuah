import { describe, expect, it } from 'vitest';
import { parseParticipantCsv } from '../src/lib/participant-csv';

describe('Impor peserta', () => {
  it('mendukung BOM, titik koma, tanda kutip ganda, dan urutan kolom berbeda', () => {
    const csv = '\uFEFFEmail;Nama;No WhatsApp;Kata sandi\r\n Siti@Contoh.test ;"Siti; ""Aminah""";0812;"unik;123"\r\n';
    expect(parseParticipantCsv(csv)).toEqual({ rows: [{ line: 2, data: {
      email: 'siti@contoh.test', name: 'Siti; "Aminah"', phone: '0812', password: 'unik;123',
    } }], issues: [] });
  });

  it('menandai nomor baris yang perlu dikoreksi tanpa melewati baris valid setelahnya', () => {
    const csv = 'Nama,Email,Password\n\n"Nama, panjang",a@example.test,valid-123\nDuplikat,A@example.test,valid-456\nSalah,email,abc\n"Belum ditutup,x@example.test,valid-123\nBenar,b@example.test,valid-789';
    const { rows, issues } = parseParticipantCsv(csv);
    expect(rows.map(row => row.line)).toEqual([3, 7]);
    expect(issues.map(issue => issue.line)).toEqual([4, 5, 6]);
    expect(JSON.stringify(issues)).not.toContain('valid-');
  });

  it('menolak akun tanpa kata sandi, berkas kosong, dan kolom tidak lengkap', () => {
    expect(() => parseParticipantCsv('Nama,Email\nX,x@example.test')).toThrow(/Kata sandi/);
    expect(() => parseParticipantCsv('Nama,Email,Password\n')).toThrow(/belum berisi/);
    expect(parseParticipantCsv('Nama,Email,Password\nNama,x@example.test,').rows).toHaveLength(0);
  });
});
