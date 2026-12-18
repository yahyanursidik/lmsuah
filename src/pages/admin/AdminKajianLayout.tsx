/* Hallmark · pre-emit critique: P5 H5 E5 S5 R5 V4
 * Hallmark · genre: modern-minimal · macrostructure: Program workspace · design-system: design.md · designed-as-app
 */
import { useAdminAccess } from './components/admin-access';
import { Link, Outlet, useLocation, useParams } from 'react-router-dom';
import { useOne } from '@refinedev/core';
import { ArrowLeft, BookMarked, BookOpenCheck, ListChecks, GitPullRequest, LayoutDashboard, Users } from 'lucide-react';
import { ErrorAlert } from '../../components/public/UIStates';
import { DataLoading } from '../../components/ui/DataLoading';
import { getErrorMessage } from '../../lib/error-message';

interface ProgramHeader { id: string; title: string; status: 'draft' | 'published' | 'archived' }

export function AdminKajianLayout() {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const { query, result: program } = useOne<ProgramHeader>({ resource: 'programs', id: id || '' });
  const capabilities = useOne<{ programRevisions: boolean; privatePdf: boolean }>({ resource: 'program-capabilities', id: 'general' });
  const { canViewEnrollments } = useAdminAccess();
  const menuItems = [
    { label: 'Ringkasan', href: `/admin/programs/${id}`, icon: LayoutDashboard },
    { label: 'Persiapan program', href: `/admin/programs/${id}/setup`, icon: ListChecks },
    { label: 'Seri & Kitab', href: `/admin/programs/${id}/references`, icon: BookMarked },
    { label: 'Pertemuan & Materi', href: `/admin/programs/${id}/curriculum`, icon: BookOpenCheck },
    { label: 'Review & Revisi', href: `/admin/programs/${id}/revisions`, icon: GitPullRequest },
    { label: 'Peserta', href: `/admin/programs/${id}/participants`, icon: Users },
  ].filter(item => canViewEnrollments !== false || !item.href.endsWith('/participants'));

  if (query.isLoading) return <DataLoading label="Memuat program kajian…" />;
  if (query.isError || !program) return <ErrorAlert message={getErrorMessage(query.error, 'Program tidak ditemukan atau tidak dapat dimuat.')} onRetry={() => query.refetch()} />;

  return (
    <div className="program-workspace mx-auto max-w-[90rem] space-y-6">
      <header className="flex min-w-0 items-start gap-3 border-b border-slate-200/80 pb-5">
        <Link
          to="/admin/programs"
          aria-label="Kembali ke daftar program" 
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            {program?.status && (
              <span className={`rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${
                program.status === 'published' 
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700' 
                  : program.status === 'draft'
                  ? 'bg-amber-50 border-amber-200 text-amber-700'
                  : 'bg-slate-100 border-slate-200 text-slate-600'
              }`}>
                {program.status === 'published' ? 'Terbit' : program.status === 'draft' ? 'Draf' : 'Diarsipkan'}
              </span>
            )}
          </div>
          <h1 className="mt-1.5 min-w-0 break-words text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {program?.title || 'Program tidak ditemukan'}
          </h1>
        </div>
      </header>

      <div className="grid min-w-0 grid-cols-1 gap-5 lg:grid-cols-[14rem_minmax(0,1fr)]">
        <aside aria-label="Menu pengelolaan program" className="min-w-0 lg:sticky lg:top-20 lg:self-start">
          <nav aria-label="Navigasi program" className="grid grid-cols-2 gap-1 rounded-xl border border-slate-200/80 bg-white p-1.5 shadow-xs sm:grid-cols-3 lg:grid-cols-1">
            {menuItems.map((item) => { 
              const Icon = item.icon; 
              const active = location.pathname === item.href; 
              return (
                <Link 
                  key={item.href} 
                  to={item.href} 
                  aria-current={active ? 'page' : undefined} 
                  className={`inline-flex min-h-11 min-w-0 items-center gap-2 rounded-lg px-2 text-xs sm:text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                    active 
                      ? 'bg-emerald-50 border border-emerald-200/80 text-emerald-700 font-semibold shadow-2xs' 
                      : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 border border-transparent'
                  }`}
                >
                  <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-emerald-600' : 'text-slate-400'}`} aria-hidden="true" />
                  <span className="[overflow-wrap:anywhere]">{item.label}</span>
                </Link>
              ); 
            })}
          </nav>
        </aside>
        <div className="min-w-0">{capabilities.query.isLoading ? <DataLoading label="Memeriksa alur penyuntingan…" /> : capabilities.query.isError ? <ErrorAlert message="Alur penyuntingan belum dapat diperiksa. Coba lagi sebelum mengubah program." onRetry={() => capabilities.query.refetch()} /> : <Outlet context={{ programStatus: program.status, revisionMode: capabilities.result?.programRevisions === true, privatePdf: capabilities.result?.privatePdf === true }} />}</div>
      </div>
    </div>
  );
}
