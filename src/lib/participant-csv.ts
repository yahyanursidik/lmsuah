import { newParticipant, type NewParticipant } from '../../shared/admin-participant';

export type ImportRow = { line: number; data: NewParticipant };
export type ImportIssue = { line: number; reason: string; email?: string };

function cells(line: string, separator: string) {
  const fields: string[] = [];
  let field = '';
  let quoted = false;
  let closed = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i]!;
    if (quoted) {
      if (char !== '"') field += char;
      else if (line[i + 1] === '"') { field += '"'; i++; }
      else { quoted = false; closed = true; }
    } else if (char === separator) {
      fields.push(field);
      field = '';
      closed = false;
    } else if (char === '"' && field === '' && !closed) quoted = true;
    else if (char === '"' || (closed && !/\s/.test(char))) return null;
    else if (!closed) field += char;
  }
  return quoted ? null : [...fields, field];
}

export function parseParticipantCsv(csv: string) {
  const lines = csv.replace(/^\uFEFF/, '').split(/\r\n?|\n/);
  const header = lines.shift() || '';
  const separator = header.includes(';') ? ';' : ',';
  const keys = cells(header, separator)?.map(key => key.toLowerCase().replace(/[\s._-]/g, '')) || [];
  const name = keys.findIndex(key => ['nama', 'namalengkap', 'name'].includes(key));
  const email = keys.indexOf('email');
  const phone = keys.findIndex(key => /^(no|nomor)?(wa|whatsapp|hp|telp|telepon|phone)$/.test(key));
  const password = keys.findIndex(key => ['katasandi', 'password', 'sandi'].includes(key));
  if (name < 0 || email < 0 || password < 0) throw new Error('Kolom Nama, Email, dan Kata sandi wajib ada. Gunakan templat CSV.');
  const rows: ImportRow[] = [];
  const issues: ImportIssue[] = [];
  const seen = new Set<string>();
  for (const [index, lineText] of lines.entries()) {
    if (!lineText.trim()) continue;
    const line = index + 2;
    const fields = cells(lineText, separator);
    if (!fields || fields.length !== keys.length) {
      issues.push({ line, reason: 'Periksa jumlah kolom dan tanda kutip. Tulis satu peserta per baris.' });
      continue;
    }
    const result = newParticipant.safeParse({
      name: fields[name], email: fields[email], phone: fields[phone], password: fields[password],
    });
    if (!result.success) {
      issues.push({ line, reason: result.error.issues[0]!.message });
    } else if (seen.has(result.data.email)) {
      issues.push({ line, reason: 'Email ganda dalam berkas.', email: result.data.email });
    } else {
      seen.add(result.data.email);
      rows.push({ line, data: result.data });
    }
  }
  if (!rows.length && !issues.length) throw new Error('Berkas belum berisi peserta.');
  return { rows, issues };
}
