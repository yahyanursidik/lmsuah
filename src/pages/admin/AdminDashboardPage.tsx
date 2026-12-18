/* Hallmark · genre: modern-minimal · macrostructure: Task Queue Workbench · design-system: design.md · designed-as-app */
import { hiddenAdminLinks, useAdminAccess } from './components/admin-access';
import { useOne } from '@refinedev/core';
import { ArrowRight, BookOpen, CalendarDays, Library, MapPin, Megaphone, RefreshCw, Settings, UsersRound } from 'lucide-react';
import { Link } from 'react-router-dom';
import { DashboardState } from '@/components/ui/DashboardState';

type Item = { id: string; title?: string; programId?: string };
const countFormat = new Intl.NumberFormat('id-ID');
const dateFormat = new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' });
const operations = [
  { label: 'Kelola program', href: '/admin/programs', icon: BookOpen },
  { label: 'Draf pertemuan', href: '/admin/lessons?status=draft', icon: Library },
  { label: 'Peserta & pengguna', href: '/admin/users', icon: UsersRound },
  { label: 'Atur jadwal', href: '/admin/schedules', icon: CalendarDays },
  { label: 'Lokasi majelis', href: '/admin/venues', icon: MapPin },
  { label: 'Pengumuman', href: '/admin/announcements', icon: Megaphone },
  { label: 'Pengaturan sistem', href: '/admin/settings', icon: Settings },
];

type Summary = {
  id: string; programs: number; lessons: number; venues: number; schedules: number;
  programDraftCount: number; lessonDraftCount: number; draftPrograms: Item[]; draftLessons: Item[];
};

function DraftQueue({ title, items, count, linkFor, empty }: {
  title: string;
  items: Item[];
  count: number;
  linkFor: (item: Item) => string;
  empty: string;
}) {
  return <section className="dash-queue">
    <h3>{title}<span className="dash-queue-count">{countFormat.format(count)} draf</span></h3>
    {!items.length
      ? <DashboardState empty={empty} />
      : <ul className="dash-list">{items.slice(0, 3).map(item => <li key={item.id}>
        <Link to={linkFor(item)} className="dash-row"><span><strong>{item.title}</strong></span><ArrowRight size={16} aria-hidden="true" /></Link>
      </li>)}</ul>}
    {count > 3 && <p className="dash-meta">Menampilkan 3 draf terbaru.</p>}
  </section>;
}

export function AdminDashboardPage() {
  const hidden = hiddenAdminLinks(useAdminAccess());
  const { result, query } = useOne<Summary>({ resource: 'admin', id: 'summary', queryOptions: { staleTime: 0 } });
  const metrics = [
    { label: 'Program kajian', total: result?.programs, href: '/admin/programs', icon: BookOpen },
    { label: 'Pertemuan', total: result?.lessons, href: '/admin/lessons', icon: Library },
    { label: 'Lokasi aktif', total: result?.venues, href: '/admin/venues', icon: MapPin },
    { label: 'Agenda tercatat', total: result?.schedules, href: '/admin/schedules', icon: CalendarDays },
  ];
  const refreshing = query.isFetching;

  return <div className="dash-workbench">
    <header className="dash-heading">
      <div><h1>Dashboard admin</h1><p className="dash-meta">{dateFormat.format(new Date())} · WIB</p></div>
      <button type="button" className="portal-button" disabled={refreshing} aria-busy={refreshing} onClick={() => void query.refetch()}>
        <RefreshCw size={16} aria-hidden="true" /> {refreshing ? 'Memuat…' : 'Segarkan'}
      </button>
    </header>
    <section className="dash-metrics" aria-label="Ringkasan pengelolaan">
      {metrics.map(({ label, total, href, icon: Icon }) => <Link key={label} to={href}>
        <Icon size={18} aria-hidden="true" />
        <strong>{total == null ? '…' : countFormat.format(total)}</strong>{' '}
        <span>{label}</span>
        {total == null && <small>{query.isLoading ? 'Memuat…' : 'Tidak tersedia'}</small>}
      </Link>)}
    </section>
    {query.isError && <p role="alert" className="portal-feedback portal-feedback--error">Ringkasan belum dapat diperbarui. Pilih Segarkan untuk mencoba lagi.</p>}
    <div className="dash-grid">
      <section className="dash-panel dash-panel--learning" aria-labelledby="admin-queue">
        <div className="dash-panel-head"><h2 id="admin-queue">Perlu perhatian</h2><Link className="dash-link" to="/admin/programs?status=draft">Semua program draft <ArrowRight size={16} aria-hidden="true" /></Link></div>
        {query.isLoading && <DashboardState loading="Memuat draf…"/>}
        {result && <><DraftQueue title="Program" items={result.draftPrograms} count={result.programDraftCount} empty="Tidak ada program draf." linkFor={item => '/admin/programs/' + encodeURIComponent(item.id)} />
        <DraftQueue title="Pertemuan" items={result.draftLessons} count={result.lessonDraftCount} empty="Tidak ada pertemuan draf." linkFor={item => item.programId
          ? '/admin/programs/' + encodeURIComponent(item.programId) + '/curriculum?' + new URLSearchParams({ lesson: item.id })
          : '/admin/lessons'} /></>}
      </section>
      <section className="dash-panel" aria-labelledby="admin-tools">
        <div className="dash-panel-head"><h2 id="admin-tools">Area kerja</h2></div>
        <ul className="dash-list">{operations.filter(item => !hidden.includes(item.href)).map(({ label, href, icon: Icon }) => <li key={href}>
          <Link to={href} className="dash-row"><Icon size={18} aria-hidden="true" /><span><strong>{label}</strong></span><ArrowRight size={16} aria-hidden="true" /></Link>
        </li>)}</ul>
      </section>
    </div>
  </div>;
}
