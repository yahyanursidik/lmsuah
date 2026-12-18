import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useList } from '@refinedev/core';
import { Users } from 'lucide-react';
import { DashboardState } from '@/components/ui/DashboardState';
import { AdminParticipantDetailDrawer } from './components/AdminParticipantDetailDrawer';
import { enrollmentLabels, formatAccountDate } from './components/directory';
import { DirectoryPager, pageSize } from './components/DirectoryPager';
import './admin-users.css';

interface EnrollmentItem {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  programId: string;
  status: string;
  enrolledAt: string;
}

export function AdminParticipantsPage() {
  const { id } = useParams<{ id: string }>();
  return <EnrollmentDirectory key={id} programId={id}/>;
}

export function EnrollmentDirectory({ programId }: { programId?: string }) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState('');
  const { query, result } = useList<EnrollmentItem>({
    resource: 'enrollments', pagination: { mode: 'off' },
    filters: programId ? [{ field: 'programId', operator: 'eq', value: programId }] : [],
  });
  const programs = useList<{ id: string; title: string }>({
    resource: 'programs', pagination: { mode: 'off' }, queryOptions: { enabled: !programId },
  });
  const titles = new Map(programs.result.data.map(item => [item.id, item.title]));
  const filtered = result.data.filter(item => (!status || item.status === status) &&
    [item.userName, item.userEmail, enrollmentLabels[item.status], titles.get(item.programId)]
      .join(' ').toLowerCase().includes(search.trim().toLowerCase()));
  const current = Math.min(page, Math.max(1, Math.ceil(filtered.length / pageSize)));
  const busy = query.isFetching || (!programId && programs.query.isFetching);
  const refresh = () => { void query.refetch(); if (!programId) void programs.query.refetch(); };
  const reset = () => { setPage(1); setSearch(''); setStatus(''); };
  if (query.isError || (!programId && programs.query.isError)) return <DashboardState error="Pendaftaran belum dapat dimuat." onRetry={refresh} busy={busy}/>;
  if (query.isLoading || (!programId && programs.query.isLoading)) return <DashboardState loading="Memuat pendaftaran…"/>;
  return <section className="space-y-4">
    <div className="directory-filters">
      <label className="flex-1">Cari peserta<input type="search" value={search} placeholder={programId ? 'Nama atau email' : 'Nama, email, atau program'}
        onChange={e => { setSearch(e.target.value); setPage(1); }}/></label>
      <label>Status<select value={status} onChange={e => { setStatus(e.target.value); setPage(1); }}>
        <option value="">Semua status</option>
        {Object.entries(enrollmentLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select></label>
      {(status || search) && <button className="portal-button" onClick={reset}>Hapus filter</button>}
      {programId && <button className="portal-button" disabled={busy} onClick={refresh}>Segarkan</button>}
    </div>
    <div className="admin-user-directory" tabIndex={-1}>
      <h2 className="flex items-center gap-2 p-4 font-semibold" aria-live="polite"><Users size={18} aria-hidden/>
        {filtered.length} dari {result.data.length} {programId ? 'peserta' : 'pendaftaran'}</h2>
      {!filtered.length ? <DashboardState empty={result.data.length ? 'Tidak ada peserta yang cocok dengan filter.' : 'Belum ada pendaftaran.'}/> :
        <table aria-label="Data pendaftaran">
          <thead><tr><th>Peserta</th>{!programId && <th>Program</th>}<th>Tanggal daftar</th><th>Status</th></tr></thead>
          <tbody>{filtered.slice((current - 1) * pageSize, current * pageSize).map(item =>
            <tr key={item.id}>
              <td><button className="directory-name" onClick={() => setDetail(item.userId)}>{item.userName || 'Tanpa nama'}</button>
                <div className="text-slate-600">{item.userEmail}</div></td>
              {!programId && <td data-label="Program"><Link className="inline-flex min-h-11 items-center font-semibold text-emerald-800 hover:underline"
                to={'/admin/programs/' + item.programId + '/participants'}>{titles.get(item.programId) || 'Lihat program'}</Link></td>}
              <td data-label="Tanggal daftar">{formatAccountDate(item.enrolledAt)}</td>
              <td data-label="Status"><span className="directory-tag" data-status={item.status}>{enrollmentLabels[item.status] || item.status}</span></td>
            </tr>)}</tbody>
        </table>}
      <DirectoryPager page={current} total={filtered.length} onChange={setPage} label="pendaftaran"/>
    </div>
    {detail && <AdminParticipantDetailDrawer userId={detail} onClose={() => setDetail('')}/>}
  </section>;
}
