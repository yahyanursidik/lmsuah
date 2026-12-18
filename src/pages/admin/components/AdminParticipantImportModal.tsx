import { useState } from 'react';
import { Download, Upload } from 'lucide-react';
import { getErrorMessage } from '@/lib/error-message';
import { parseParticipantCsv, type ImportRow, type ImportIssue } from '@/lib/participant-csv';
import { fetchWrapper } from '@/providers/dataProvider';
import { importBatchSize, type ImportSummary } from '../../../../shared/admin-participant';
import { ParticipantDialog } from './ParticipantDialog';

const template = 'data:text/csv;charset=utf-8,' + encodeURIComponent('\uFEFFNama,Email,No WhatsApp,Kata sandi\r\n');

export function AdminParticipantImportModal({ onClose, onRefresh }: {
  onClose: () => void; onRefresh: () => void;
}) {
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [issues, setIssues] = useState<ImportIssue[]>([]);
  const [inserted, setInserted] = useState(0);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  async function select(file: File) {
    setRows([]);
    setIssues([]);
    setInserted(0);
    setError('');
    if (!file.name.toLowerCase().endsWith('.csv') || file.size > 2 * 1024 * 1024) return setError('Pilih berkas CSV hingga 2 MB.');
    setPending(true);
    try {
      const parsed = parseParticipantCsv(await file.text());
      setRows(parsed.rows);
      setIssues(parsed.issues);
    } catch (reason) {
      setError(getErrorMessage(reason, 'Berkas gagal dibaca.'));
    } finally {
      setPending(false);
    }
  }

  async function submit() {
    if (pending || !rows.length) return;
    setPending(true);
    setError('');
    let saved = 0;
    try {
      for (let offset = 0; offset < rows.length; offset += importBatchSize) {
        const batch = rows.slice(offset, offset + importBatchSize);
        const response = await fetchWrapper('/api/admin/participants', {
          method: 'POST', body: JSON.stringify({ action: 'import', participants: batch.map(row => row.data) }),
        });
        const { data: { summary } } = await response.json() as { data: { summary: ImportSummary } };
        saved += summary.inserted;
        setInserted(count => count + summary.inserted);
        setIssues(previous => [...previous, ...summary.errors.map(issue => ({
          ...issue, line: batch.find(row => row.data.email === issue.email)?.line ?? 0,
        }))]);
        setRows(previous => previous.slice(batch.length));
      }
    } catch (reason) {
      setError(getErrorMessage(reason, 'Impor terhenti. Periksa daftar pengguna sebelum mencoba lagi.'));
    } finally {
      if (saved) onRefresh();
      setPending(false);
    }
  }

  return <ParticipantDialog title="Impor peserta" icon={Upload} onClose={onClose} pending={pending}>
    {close => <div className="space-y-4">
      <p>Isi satu peserta per baris. Nama, email, dan kata sandi wajib diisi. Gunakan kata sandi berbeda, minimal 8 karakter. Nomor telepon boleh kosong.</p>
      <a href={template} download="templat-peserta.csv" className="portal-button"><Download size={17} />Unduh templat CSV</a>
      <label className="block font-semibold">Berkas CSV (maksimal 2 MB)
        <input type="file" accept=".csv,text/csv" disabled={pending} className="mt-2 block min-h-11 w-full cursor-pointer rounded-lg border border-slate-300 p-2 font-normal file:mr-3 file:font-semibold file:text-emerald-800"
          onClick={event => { event.currentTarget.value = ''; }}
          onChange={event => { const file = event.target.files?.[0]; if (file) void select(file); }} />
      </label>
      <p className="text-xs text-slate-600">Gunakan koma atau titik koma sebagai pemisah. Jaga kerahasiaan berkas dan hapus salinannya setelah selesai.</p>
      {(rows.length + issues.length + inserted > 0) && <p role="status" className="rounded-lg bg-emerald-50 p-3 font-semibold text-emerald-950">
        {rows.length} siap diimpor · {inserted} berhasil · {issues.length} perlu diperiksa
      </p>}
      {issues.length > 0 && <div className="max-h-36 overflow-auto rounded-lg bg-amber-50 p-3 text-amber-950">
        <strong>Perbaiki baris berikut dan unggah ulang secara terpisah.</strong>
        <ul>{issues.map(issue => <li key={issue.line || issue.email}>{issue.line ? 'Baris ' + issue.line : 'Akun'} {issue.email} — {issue.reason}</li>)}</ul>
      </div>}
      {rows.length > 0 && <ol className="max-h-48 divide-y divide-slate-200 overflow-auto">
        {rows.map(row => <li className="py-2" key={row.line}><strong>{row.line}. {row.data.name}</strong>
          <div className="text-slate-600">{row.data.email} {row.data.phone}</div></li>)}
      </ol>}
      {error && <p role="alert" className="text-rose-800">{error}</p>}
      <footer className="flex flex-wrap justify-end gap-2 border-t border-slate-200 pt-4">
        <button className="portal-button" disabled={pending} onClick={close}>Tutup</button>
        {rows.length > 0 && <button className="portal-button portal-button--primary" disabled={pending} onClick={submit}>
          {pending ? 'Mengimpor…' : 'Impor ' + rows.length + ' peserta'}</button>}
      </footer>
    </div>}
  </ParticipantDialog>;
}
