import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useInvalidate } from '@refinedev/core';
import { useQueryClient } from '@tanstack/react-query';
import { Trash2, Users } from 'lucide-react';
import { DashboardState } from '@/components/ui/DashboardState';
import { getErrorMessage } from '@/lib/error-message';
import { AdminParticipantDetailDrawer } from './components/AdminParticipantDetailDrawer';
import { AdminDeleteDialog } from './components/AdminDeleteDialog';
import { enrollmentLabels, formatAccountDate } from './components/directory';
import { DirectoryPager } from './components/DirectoryPager';
import { useAdminDirectory } from './components/useAdminDirectory';
import './admin-users.css';

interface EnrollmentItem {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  programId: string;
  programTitle: string;
  status: string;
  enrolledAt: string;
}

type Directory = { total: number; matches: number; items: EnrollmentItem[] };

export function AdminParticipantsPage() {
  const { id } = useParams<{ id: string }>();
  return <EnrollmentDirectory key={id} programId={id}/>;
}

export function EnrollmentDirectory({ programId, initialSearch }: { programId?: string; initialSearch?: string }) {
  const [status, setStatus] = useState('');
  const [detail, setDetail] = useState('');
  const [deleting, setDeleting] = useState<EnrollmentItem | null>(null);
  const [notice, setNotice] = useState('');
  const client = useQueryClient();
  const invalidate = useInvalidate();
  const { query, loading, page, setPage, search, changeSearch } = useAdminDirectory<Directory>(
    'enrollments', { directory: '1', status, programId: programId || '' }, true, initialSearch,
  );
  const refresh = () => void query.refetch();
  const reset = () => { changeSearch(''); setStatus(''); };
  const result = query.data;

  return <section className="space-y-4">
    <div className="directory-filters">
      <label className="flex-1">Cari peserta<input type="search" value={search} placeholder={programId ? 'Nama atau email' : 'Nama, email, atau program'}
        onChange={e => changeSearch(e.target.value)}/></label>
      <label>Status<select value={status} onChange={e => { setStatus(e.target.value); setPage(1); }}>
        <option value="">Semua status</option>
        {Object.entries(enrollmentLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select></label>
      {(status || search) && <button className="portal-button" onClick={reset}>Hapus filter</button>}
      <button className="portal-button" disabled={loading || query.isFetching} onClick={refresh}>Segarkan</button>
    </div>
    {notice && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900 [overflow-wrap:anywhere]">{notice}</p>}
    {loading ? <DashboardState loading="Memuat pendaftaran…"/> :
      query.isError || !result ? <DashboardState error={getErrorMessage(query.error, 'Pendaftaran belum dapat dimuat.')} onRetry={refresh} busy={query.isFetching}/> :
      <div className="admin-user-directory" tabIndex={-1}>
        <h2 className="flex items-center gap-2 p-4 font-semibold" aria-live="polite"><Users size={18} aria-hidden/>
          {result.matches} dari {result.total} {programId ? 'peserta' : 'pendaftaran'}</h2>
        {!result.items.length ? <DashboardState empty={result.total ? 'Tidak ada peserta yang cocok dengan filter.' : 'Belum ada pendaftaran.'}/> :
          <table aria-label="Data pendaftaran">
            <thead><tr><th>Peserta</th>{!programId && <th>Program</th>}<th>Tanggal daftar</th><th>Status</th><th>Tindakan</th></tr></thead>
            <tbody>{result.items.map(item =>
              <tr key={item.id}>
                <td><button className="directory-name" onClick={() => setDetail(item.userId)}>{item.userName || 'Tanpa nama'}</button>
                  <div className="text-slate-600">{item.userEmail}</div></td>
                {!programId && <td data-label="Program"><Link className="inline-flex min-h-11 items-center font-semibold text-emerald-800 hover:underline"
                  to={'/admin/programs/' + item.programId + '/participants'}>{item.programTitle}</Link></td>}
                <td data-label="Tanggal daftar">{formatAccountDate(item.enrolledAt)}</td>
                <td data-label="Status"><span className="directory-tag" data-status={item.status}>{enrollmentLabels[item.status] || item.status}</span></td>
                <td><div className="directory-actions">
                  {item.status === 'completed' ? <span>Riwayat dilindungi</span> :
                    <button className="directory-delete" aria-label={'Hapus pendaftaran ' + item.userName + ' di ' + item.programTitle}
                      onClick={() => setDeleting(item)}><Trash2 aria-hidden/>Hapus pendaftaran</button>}
                </div></td>
              </tr>)}</tbody>
          </table>}
        <DirectoryPager page={page} total={result.matches} onChange={setPage} label="pendaftaran"/>
      </div>}
    {detail && <AdminParticipantDetailDrawer userId={detail} onClose={() => setDetail('')}/>}
    {deleting && <AdminDeleteDialog title="Hapus pendaftaran?" name={deleting.userName + ' · ' + deleting.userEmail}
      url={'/api/enrollments/' + encodeURIComponent(deleting.id)}
      body={{ programId: deleting.programId, userId: deleting.userId, status: deleting.status }}
      onClose={() => setDeleting(null)} onDeleted={() => {
        setNotice('Pendaftaran ' + deleting.userName + ' di ' + deleting.programTitle + ' dihapus. Akun tetap tersedia.');
        setDeleting(null);
        void client.invalidateQueries({ queryKey: ['admin-directory'] });
        void invalidate({ resource: 'enrollments', invalidates: ['list'] });
      }}>
      <p>Pendaftaran pada <strong>{deleting.programTitle}</strong> akan dihapus permanen. Akun peserta dan pendaftaran di program lain tetap tersedia.</p>
      <p className="mt-2">Jika ada progres, catatan, atau percobaan kuis, penghapusan akan dibatalkan.</p>
    </AdminDeleteDialog>}
  </section>;
}
