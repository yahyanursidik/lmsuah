
import { matchesDiscoverySearch, useDiscoveryFilters } from '@/lib/public-discovery';
import { useParams, Link } from 'react-router-dom';
import { AppImage } from '@/components/ui/AppImage';
import { useOne, useList, useGetIdentity } from '@refinedev/core';
import { BookOpen, CheckCircle2, ChevronRight, Play } from 'lucide-react';
import { programProgress } from '@/lib/learning-progress';
import type { PortalProgram, PortalLesson } from './useParticipantPortalData';
import { useLearningData } from '@/lib/useLearningData';
import { LearningSyncNotice } from '@/components/ui/LearningSyncNotice';
import { DashboardState } from '@/components/ui/DashboardState';

export function ParticipantProgramDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data: identity } = useGetIdentity<{ id: string }>();
  const userId = identity?.id || '';
  const learning = useLearningData(userId);

  const { query: programQuery, result: program } = useOne<PortalProgram>({
    resource: 'programs',
    id: id || '',
    queryOptions: { enabled: !!id, placeholderData: undefined },
  });

  const { query: lessonsQuery, result: lessons } = useList<PortalLesson>({
    resource: 'lessons', meta: { audience: 'public' },
    pagination: { mode: 'off' },
    filters: [{ field: 'programId', operator: 'eq', value: program?.id }, { field: 'status', operator: 'eq', value: 'published' }],
    sorters: [{ field: 'sequence', order: 'asc' }],
    queryOptions: { enabled: program?.status === 'published', placeholderData: undefined },
  });

  const { params, change, search: query, setSearch, reset } = useDiscoveryFilters();
  const requested = params.get('status');
  const status = requested && ['selesai', 'berjalan', 'baru'].includes(requested) ? requested : '';
  const programLessons = (lessons?.data || []).filter(item => item.status === 'published' && item.programId === program?.id);
  const progress = new Map(learning.progress.map(item => [item.lessonId, item]));
  const info = programProgress(programLessons, learning.progress);
  const visible = programLessons.filter(item => {
    const entry = progress.get(item.id);
    const state = entry?.isCompleted ? 'selesai' : entry ? 'berjalan' : 'baru';
    return (!status || status === state) && matchesDiscoverySearch(query, [String(item.sequence), item.title, item.description]);
  });

  if (programQuery.isLoading || lessonsQuery.isLoading || learning.loading) return <DashboardState loading="Memuat pertemuan…" />;
  if ((programQuery.isError && ![403, 404].includes(programQuery.error?.statusCode || 0)) || lessonsQuery.isError) return <DashboardState error="Program atau daftar pertemuan belum dapat dimuat."
    onRetry={() => programQuery.isError ? programQuery.refetch() : lessonsQuery.refetch()} busy={programQuery.isFetching || lessonsQuery.isFetching} />;

  if (!program || program.status !== 'published' || programQuery.isError) {
    return <div className="py-12 text-center"><h1 className="text-lg font-bold">Program tidak ditemukan.</h1><Link to="/belajar" className="dash-link">Kembali ke kajian saya</Link></div>;
  }

  const { next } = info;
  return (
    <div className="space-y-6 break-words pb-12">
      <LearningSyncNotice {...learning} />

      <header className="rounded-2xl bg-white p-6 border border-stone-200 shadow-sm">
        {program.coverImage && <div className="mb-5 h-48 overflow-hidden rounded-xl sm:h-64"><AppImage src={String(program.coverImage)} alt={`Sampul ${program.title}`} kind="program" loading="eager" className="h-full w-full object-cover" /></div>}
        <h1 className="text-2xl font-bold tracking-tight text-slate-950">{program.title}</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">{program.description || 'Deskripsi program belum tersedia.'}</p>
        
        {!learning.error && programLessons.length > 0 && <div className="mt-6">
          <div className="flex flex-wrap gap-2 items-center justify-between text-xs">
            <span className="font-semibold text-slate-500">Progres Belajar</span>
            <span className="font-bold text-slate-900">{info.completedCount} dari {info.totalCount} pertemuan selesai ({info.percentage}%)</span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-stone-100">
            <div className="h-full rounded-full bg-emerald-700" style={{ width: `${info.percentage}%` }} />
          </div>
          {next && <Link className="portal-button portal-button--primary mt-4" to={'/belajar/lesson/' + next.id}>
            <Play size={16} /> Buka pertemuan {next.sequence}
          </Link>}
        </div>}
        <nav className="mt-3 flex flex-wrap gap-x-5" aria-label="Tautan kajian">
          <Link className="dash-link" to={'/belajar/katalog/' + program.id}>Detail dan pendaftaran</Link>
          <Link className="dash-link" to={'/belajar/jadwal?programId=' + program.id}>Jadwal kajian</Link>
        </nav>
      </header>

      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-slate-950">Daftar Pertemuan</h2>
        </div>
        
        {(programLessons.length > 1 || query || status) && <div className="mb-4 flex flex-col gap-2 sm:flex-row">
          <input type="search" aria-label="Cari pertemuan" placeholder="Cari nomor, judul, atau topik" value={query}
            className="min-h-11 min-w-0 flex-1 rounded-lg border border-stone-300 bg-white px-3 text-sm"
            onChange={event => setSearch(event.target.value)} />
          <select aria-label="Status pertemuan" className="min-h-11 rounded-lg border border-stone-300 bg-white px-3 text-sm"
            value={status} onChange={event => change({ status: event.target.value }, true)}>
            <option value="">Semua status</option><option value="baru">Belum mulai</option>
            <option value="berjalan">Berjalan</option><option value="selesai">Selesai</option>
          </select>
        </div>}
        <div className="overflow-hidden rounded-xl border border-stone-200 bg-white">
          {visible.length > 0 ? (
            <ul className="divide-y divide-stone-100">
              {visible.map((lesson) => {
                const itemProgress = progress.get(lesson.id);
                const isCompleted = itemProgress?.isCompleted;
                const hasStarted = !!itemProgress;
                
                return (
                  <li key={lesson.id}>
                    <Link
                      to={`/belajar/lesson/${lesson.id}`}
                      className="flex items-center justify-between gap-2 p-3 hover:bg-stone-50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-700 transition-colors group"
                    >
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${isCompleted ? 'bg-emerald-50 text-emerald-800' : hasStarted ? 'bg-amber-50 text-amber-800' : 'bg-stone-100 text-slate-500'} group-hover:bg-emerald-50 group-hover:text-emerald-800`}>
                          {isCompleted ? <CheckCircle2 className="h-5 w-5" /> : hasStarted ? <Play className="h-4 w-4" /> : <BookOpen className="h-4 w-4" />}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="break-words text-sm font-semibold text-slate-900 group-hover:text-emerald-800 transition-colors">
                            Pertemuan {lesson.sequence}: {lesson.title}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {lesson.description || 'Pilih untuk melihat materi dan kuis'}
                          </p>
                          <span className={`mt-1 block text-xs font-semibold ${isCompleted ? 'text-emerald-700' : hasStarted ? 'text-amber-800' : 'text-slate-500'}`}>
                          {isCompleted ? 'Selesai' : hasStarted ? 'Berjalan' : 'Belum mulai'}
                          </span>
                        </div>
                      </div>
                      <div className="shrink-0">
                        <ChevronRight className="h-5 w-5 text-stone-300 group-hover:text-emerald-600 transition-colors" />
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="p-10 text-center text-sm text-slate-500">
              <BookOpen className="mx-auto h-7 w-7 mb-3 text-slate-300" />
              {programLessons.length ? <>
                <p role="status">Pertemuan tidak ditemukan.</p>
                <button type="button" className="dash-link" onClick={reset}>Hapus filter</button>
              </> : 'Belum ada pertemuan untuk program ini.'}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
