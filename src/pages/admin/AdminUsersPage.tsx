import { useAdminAccess } from './components/admin-access';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useInvalidate } from '@refinedev/core';
import { BookOpen, KeyRound, Pencil, RefreshCw, ShieldPlus, Upload, UserPlus, Users, X } from 'lucide-react';
import { DashboardState } from '@/components/ui/DashboardState';
import { getErrorMessage } from '@/lib/error-message';
import { fetchWrapper } from '@/providers/dataProvider';
import { AdminAccountForm, type Account, type AccountAction } from './components/AdminAccountForm';
import { AdminParticipantDetailDrawer } from './components/AdminParticipantDetailDrawer';
import { AdminParticipantImportModal } from './components/AdminParticipantImportModal';
import { DirectoryPager, pageSize } from './components/DirectoryPager';
import { formatAccountDate, roleLabels } from './components/directory';
import { EnrollmentDirectory } from './AdminParticipantsPage';
import './admin-users.css';

type Role = { id: string; name: string };
type DirectoryEntry = Account & {
  roles: string[]; createdAt: string; lastLoginAt?: string; enrollmentCount: number; hasPassword: boolean;
};
type Directory = { userRoles: DirectoryEntry[]; roles: Role[]; viewerId: string; isSuperAdmin: boolean };

export function AdminUsersPage() {
  const [params, setParams] = useSearchParams();
  const { canViewEnrollments } = useAdminAccess();
  const registrations = canViewEnrollments !== false && params.get('tab') === 'enrollments';
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [page, setPage] = useState(1);
  const [action, setAction] = useState<AccountAction | null>(null);
  const [detail, setDetail] = useState('');
  const [importing, setImporting] = useState(false);
  const [notice, setNotice] = useState('');
  const invalidate = useInvalidate();
  const directory = useQuery({
    queryKey: ['admin-directory'], retry: false, gcTime: 0,
    queryFn: async ({ signal }) => {
      const response = await fetchWrapper('/api/admin/roles', { signal });
      const payload = await response.json();
      return (payload.data || payload) as Directory;
    },
  });

  const refresh = () => {
    void directory.refetch();
    void invalidate({ resource: 'enrollments', invalidates: ['list'] });
  };
  const users = directory.data?.userRoles || [];
  const roles = (directory.data?.roles || []).map(item => ({ id: item.id, name: roleLabels[item.id] || item.name }));
  const filtered = users.filter(item => (!role || item.roles.includes(role)) &&
    [item.name, item.email, item.phone, ...item.roles.map(key => roleLabels[key] || key)]
      .join(' ').toLowerCase().includes(search.trim().toLowerCase()));
  const current = Math.min(page, Math.max(1, Math.ceil(filtered.length / pageSize)));
  const participants = users.filter(item => item.enrollmentCount > 0 || item.roles.includes('participant')).length;
  const admins = users.filter(item => item.roles.some(id => id.includes('admin'))).length;
  const reset = () => { setSearch(''); setRole(''); setPage(1); };

  return <div className="space-y-5">
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div><h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Peserta & pengguna</h1>
        {directory.data && <p className="mt-2 text-sm text-slate-600">{users.length} pengguna · {participants} peserta · {admins} admin</p>}
      </div>
      <div className="directory-tools flex flex-wrap gap-2">
        <button className="portal-button portal-button--primary" onClick={() => setAction({ kind: 'create' })}><UserPlus size={17}/>Tambah peserta</button>
        <button className="portal-button" onClick={() => setImporting(true)}><Upload size={17}/>Impor CSV</button>

      </div>
    </header>
    {notice && <div role="status" className="flex items-center justify-between gap-2 rounded-lg bg-emerald-50 px-4 text-sm text-emerald-900 [overflow-wrap:anywhere]">
      {notice}<button onClick={() => setNotice('')} className="portal-icon-button" aria-label="Tutup pemberitahuan"><X size={18}/></button></div>}
    <div className="flex items-center justify-between gap-1">
    <nav aria-label="Data pengguna" className="directory-tabs">
      <button onClick={() => setParams({})} aria-pressed={!registrations}><Users size={17}/>Semua pengguna</button>
      {canViewEnrollments !== false && <button onClick={() => setParams({ tab: 'enrollments' })} aria-pressed={registrations}><BookOpen size={17}/>Data pendaftaran</button>}
    </nav>
    <button className="portal-icon-button" disabled={directory.isFetching} onClick={refresh} aria-label="Segarkan" title="Segarkan">
      <RefreshCw size={17} className={directory.isFetching ? 'motion-safe:animate-spin' : ''}/>
    </button></div>
    {registrations ? <EnrollmentDirectory/> : directory.isLoading ? <DashboardState loading="Memuat pengguna…"/> :
      directory.isError ? <DashboardState error={getErrorMessage(directory.error, 'Data pengguna belum dapat dimuat.')} onRetry={refresh} busy={directory.isFetching}/> : <>
        <div className="directory-filters">
          <label className="flex-1">Cari pengguna<input type="search" placeholder="Nama, email, atau telepon" value={search}
            onChange={event => { setSearch(event.target.value); setPage(1); }}/></label>
          <label>Peran<select value={role} onChange={event => { setRole(event.target.value); setPage(1); }}>
            <option value="">Semua peran</option>
            {roles.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select></label>
          {(role || search) && <button className="portal-button" onClick={reset}>Hapus filter</button>}
        </div>
        <div className="admin-user-directory" tabIndex={-1}>
          <p className="px-4 py-3 font-semibold" role="status">{filtered.length} dari {users.length} pengguna</p>
          {!filtered.length ? <DashboardState empty={users.length ? 'Tidak ada pengguna yang cocok dengan filter.' : 'Belum ada pengguna.'}/> :
            <table aria-label="Pengguna dan hak akses">
              <thead><tr><th>Pengguna</th><th>Kontak</th><th>Terdaftar / masuk terakhir</th><th>Peran</th><th>Tindakan</th></tr></thead>
              <tbody>{filtered.slice((current - 1) * pageSize, current * pageSize).map(item => {
                const self = item.userId === directory.data?.viewerId;
                const protectedUser = item.roles.includes('super_administrator') && !directory.data?.isSuperAdmin;
                const choices = roles.filter(option => !item.roles.includes(option.id) && (option.id !== 'super_administrator' || directory.data?.isSuperAdmin));
                return <tr key={item.userId}>
                  <td><button className="directory-name" onClick={() => setDetail(item.userId)}>{item.name}</button>
                    <div className="text-slate-600">{item.enrollmentCount ?? 0} pendaftaran</div></td>
                  <td data-label="Kontak"><div>{item.email}{item.phone && <div className="text-slate-600">{item.phone}</div>}</div></td>
                  <td data-label="Akun"><div><p>{formatAccountDate(item.createdAt)}</p>
                    <p className="text-xs text-slate-600">Masuk terakhir<br/>{formatAccountDate(item.lastLoginAt)}</p></div></td>
                  <td data-label="Peran"><div className="flex flex-wrap gap-1">
                    {!item.roles.length && 'Tanpa peran'}
                    {item.roles.map(id => <span className="directory-tag" data-status={id.includes('admin') ? 'admin' : 'active'} key={id}>{roleLabels[id] || id}</span>)}
                  </div></td>
                  <td><div className="directory-actions">
                    {!protectedUser && <button aria-label={'Edit profil ' + item.name} onClick={() => setAction({ kind: 'update', user: item })}><Pencil/>Edit</button>}
                    {!self && !protectedUser && choices.length > 0 &&
                      <button aria-label={'Tambah peran ' + item.name} onClick={() => setAction({ kind: 'role', user: item, choices })}><ShieldPlus/>Peran</button>}
                    {!protectedUser && item.hasPassword && <button aria-label={'Ganti kata sandi ' + item.name}
                      onClick={() => setAction({ kind: 'reset-password', user: item })}><KeyRound/>Kata sandi</button>}
                    {protectedUser && <span>Hanya Super Admin</span>}
                    {!item.hasPassword && !protectedUser && <span>Tanpa kata sandi lokal</span>}
                  </div></td>
                </tr>;
              })}</tbody>
            </table>}
          <DirectoryPager page={current} total={filtered.length} onChange={setPage} label="pengguna"/>
        </div>
      </>}
    {action && <AdminAccountForm action={action} onClose={() => setAction(null)} onSaved={message => {
      setAction(null); setNotice(message); refresh();
      if (action.kind === 'create') reset();
    }}/>}
    {importing && <AdminParticipantImportModal onClose={() => setImporting(false)} onRefresh={refresh}/>}
    {detail && <AdminParticipantDetailDrawer userId={detail} onClose={() => setDetail('')}/>}
  </div>;
}
