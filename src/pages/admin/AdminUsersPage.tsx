import { useAdminAccess } from './components/admin-access';
import { lazy, Suspense, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useInvalidate } from '@refinedev/core';
import { BookOpen, KeyRound, Pencil, RefreshCw, ShieldPlus, Trash2, Upload, UserPlus, Users, X } from 'lucide-react';
import { DashboardState } from '@/components/ui/DashboardState';
import { getErrorMessage } from '@/lib/error-message';
import { canRemoveAccount } from '../../../shared/admin-directory';
import { AdminDeleteDialog } from './components/AdminDeleteDialog';
import { ParticipantDialog } from './components/ParticipantDialog';
import { useAdminDirectory } from './components/useAdminDirectory';
import { AdminAccountForm, type Account, type AccountAction } from './components/AdminAccountForm';
import { AdminParticipantDetailDrawer } from './components/AdminParticipantDetailDrawer';
import { DirectoryPager } from './components/DirectoryPager';
import { formatAccountDate, roleLabels } from './components/directory';
import { EnrollmentDirectory } from './AdminParticipantsPage';
import './admin-users.css';

const AdminParticipantImportModal = lazy(() => import('./components/AdminParticipantImportModal')
  .then(module => ({ default: module.AdminParticipantImportModal })));

type Role = { id: string; name: string };
type DirectoryEntry = Account & {
  roles: string[]; createdAt: string; lastLoginAt?: string; enrollmentCount: number; hasPassword: boolean;
};
type Directory = {
  userRoles: DirectoryEntry[]; roles: Role[]; viewerId: string; isSuperAdmin: boolean; canDeleteAccounts: boolean;
  total: number; matches: number; participants: number; admins: number;
};

export function AdminUsersPage() {
  const [params, setParams] = useSearchParams();
  const { canViewEnrollments } = useAdminAccess();
  const registrations = canViewEnrollments !== false && params.get('tab') === 'enrollments';
  const [role, setRole] = useState('');
  const [deleting, setDeleting] = useState<DirectoryEntry | null>(null);
  const [enrollmentSearch, setEnrollmentSearch] = useState('');
  const [action, setAction] = useState<AccountAction | null>(null);
  const [detail, setDetail] = useState('');
  const [importing, setImporting] = useState(false);
  const [notice, setNotice] = useState('');
  const invalidate = useInvalidate();
  const client = useQueryClient();
  const { query: directory, loading, search, changeSearch, page, setPage } =
    useAdminDirectory<Directory>('admin/roles', { role }, !registrations);

  const refresh = () => {
    void client.invalidateQueries({ queryKey: ['admin-directory'] });
    void invalidate({ resource: 'enrollments', invalidates: ['list'] });
  };
  const users = directory.data?.userRoles || [];
  const roles = (directory.data?.roles || []).map(item => ({ id: item.id, name: roleLabels[item.id] || item.name }));
  const reset = () => { changeSearch(''); setRole(''); };

  return <div className="space-y-5">
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div><h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Peserta & pengguna</h1>
        {!registrations && <p className="mt-2 min-h-5 text-sm text-slate-600">{directory.data &&
          <>{directory.data.total} pengguna · {directory.data.participants} peserta · {directory.data.admins} admin</>}</p>}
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
      {canViewEnrollments !== false && <button onClick={() => { setEnrollmentSearch(''); setParams({ tab: 'enrollments' }); }} aria-pressed={registrations}><BookOpen size={17}/>Data pendaftaran</button>}
    </nav>
    {!registrations && <button className="portal-icon-button" disabled={loading || directory.isFetching} onClick={refresh} aria-label="Segarkan" title="Segarkan">
      <RefreshCw size={17} className={directory.isFetching ? 'motion-safe:animate-spin' : ''}/>
    </button>}</div>
    {registrations ? <EnrollmentDirectory key={enrollmentSearch} initialSearch={enrollmentSearch}/> : <>
        <div className="directory-filters">
          <label className="flex-1">Cari pengguna<input type="search" placeholder="Nama, email, atau telepon" value={search}
            onChange={event => changeSearch(event.target.value)}/></label>
          <label>Peran<select value={role} onChange={event => { setRole(event.target.value); setPage(1); }}>
            <option value="">Semua peran</option>
            {role && !roles.length && <option value={role}>{roleLabels[role] || role}</option>}
            {roles.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select></label>
          {(role || search) && <button className="portal-button" onClick={reset}>Hapus filter</button>}
        </div>
        {loading ? <DashboardState loading="Memuat pengguna…"/> :
          directory.isError || !directory.data ? <DashboardState error={getErrorMessage(directory.error, 'Data pengguna belum dapat dimuat.')} onRetry={refresh} busy={directory.isFetching}/> :
          <div className="admin-user-directory" tabIndex={-1}>
          <p className="px-4 py-3 font-semibold" role="status">{directory.data.matches} dari {directory.data.total} pengguna</p>
          {!users.length ? <DashboardState empty={directory.data.total ? 'Tidak ada pengguna yang cocok dengan filter.' : 'Belum ada pengguna.'}/> :
            <table aria-label="Pengguna dan hak akses">
              <thead><tr><th>Pengguna</th><th>Kontak</th><th>Terdaftar / masuk terakhir</th><th>Peran</th><th>Tindakan</th></tr></thead>
              <tbody>{users.map(item => {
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
                    {!self && directory.data?.canDeleteAccounts && canRemoveAccount(item.roles) &&
                      <button className="directory-delete" aria-label={'Hapus akun ' + item.name} onClick={() => setDeleting(item)}>
                        <Trash2 aria-hidden/>Hapus akun
                      </button>}
                    {protectedUser && <span>Hanya Super Admin</span>}
                    {!item.hasPassword && !protectedUser && <span>Tanpa kata sandi lokal</span>}
                  </div></td>
                </tr>;
              })}</tbody>
            </table>}
          <DirectoryPager page={page} total={directory.data.matches} onChange={setPage} label="pengguna"/>
        </div>}
      </>}
    {action && <AdminAccountForm action={action} onClose={() => setAction(null)} onSaved={message => {
      setAction(null); setNotice(message); refresh();
      if (action.kind === 'create') { reset(); setParams({}); }
    }}/>}
    {deleting && deleting.enrollmentCount > 0 && <ParticipantDialog title="Akun masih terdaftar" icon={BookOpen} onClose={() => setDeleting(null)}>
      {close => <div className="space-y-4">
        <p><strong>{deleting.name}</strong> memiliki {deleting.enrollmentCount} pendaftaran. Akun ini dilindungi agar riwayat belajarnya tetap tersedia.</p>
        <div className="flex flex-wrap justify-end gap-2">
          <button className="portal-button" onClick={close}>Batal</button>
          <button className="portal-button portal-button--primary" onClick={() => {
            setEnrollmentSearch(deleting.email); setDeleting(null); setParams({ tab: 'enrollments' });
          }}>Lihat pendaftaran</button>
        </div>
      </div>}
    </ParticipantDialog>}
    {deleting && !deleting.enrollmentCount && <AdminDeleteDialog title="Hapus akun peserta?" name={deleting.name}
      confirmEmail={deleting.email} url="/api/admin/participants" body={{ userId: deleting.userId, email: deleting.email }}
      onClose={() => setDeleting(null)} onDeleted={() => {
        setNotice('Akun ' + deleting.name + ' telah dihapus.'); setDeleting(null); refresh();
      }}>
      <p>Profil, akses masuk, dan sesi akun ini akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.</p>
      <p className="mt-2">Akun dengan pendaftaran, riwayat belajar, koleksi, atau persetujuan tersimpan dilindungi.</p>
    </AdminDeleteDialog>}
    {importing && <Suspense fallback={<ParticipantDialog title="Impor peserta" icon={Upload} onClose={() => setImporting(false)}>
      {() => <p role="status">Memuat pembaca CSV…</p>}
    </ParticipantDialog>}>
      <AdminParticipantImportModal onClose={() => setImporting(false)} onRefresh={refresh}/>
    </Suspense>}
    {detail && <AdminParticipantDetailDrawer userId={detail} onClose={() => setDetail('')}/>}
  </div>;
}
