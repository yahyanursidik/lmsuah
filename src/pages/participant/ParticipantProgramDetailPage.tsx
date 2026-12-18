
import { useParams, Link } from 'react-router-dom';
import { AppImage } from '@/components/ui/AppImage';
import { useOne, useList, useGetIdentity } from '@refinedev/core';
import { BookOpen, CheckCircle2, ChevronRight, Play } from 'lucide-react';
import { getProgramProgress, getUserLessonProgress } from '@/lib/userStore';
import { useLearningData } from '@/lib/useLearningData';
import { LearningSyncNotice } from '@/components/ui/LearningSyncNotice';
import { DashboardState } from '@/components/ui/DashboardState';

export function ParticipantProgramDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data: identity } = useGetIdentity<{ id: string }>();
  const userId = identity?.id || '';
  const learning = useLearningData(userId);

  const { query: programQuery, result: program } = useOne({
    resource: 'programs',
    id: id || '',
    queryOptions: { enabled: !!id },
  });

  const { query: lessonsQuery, result: lessons } = useList<{ id: string; title: string; description?: string; sequence: number; status: string }>({
    resource: 'lessons',
    pagination: { mode: 'off' },
    filters: [{ field: 'programId', operator: 'eq', value: program?.id }, { field: 'status', operator: 'eq', value: 'published' }],
    sorters: [{ field: 'sequence', order: 'asc' }],
    queryOptions: { enabled: !!program?.id },
  });

  const programLessons = lessons?.data || [];
  const progress = getUserLessonProgress(userId);
  const info = getProgramProgress(userId, programLessons);

  if (programQuery.isLoading || lessonsQuery.isLoading || learning.loading) return <DashboardState loading="Memuat pertemuan…" />;
  if (programQuery.isError || lessonsQuery.isError) return <DashboardState error="Program atau daftar pertemuan belum dapat dimuat."
    onRetry={() => programQuery.isError ? programQuery.refetch() : lessonsQuery.refetch()} busy={programQuery.isFetching || lessonsQuery.isFetching} />;

  if (!program) {
    return <div className="py-12 text-center"><h1 className="text-lg font-bold">Program tidak ditemukan.</h1><Link to="/belajar" className="dash-link">Kembali ke kajian saya</Link></div>;
  }

  const next = programLessons.find(lesson => !progress.some(item => item.lessonId === lesson.id && item.isCompleted));
  return (
    <div className="space-y-6 pb-12">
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
      </header>

      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-slate-950">Daftar Pertemuan</h2>
        </div>
        
        <div className="overflow-hidden rounded-xl border border-stone-200 bg-white">
          {programLessons.length > 0 ? (
            <ul className="divide-y divide-stone-100">
              {programLessons.map((lesson) => {
                const itemProgress = progress.find((entry) => entry.lessonId === lesson.id);
                const isCompleted = itemProgress?.isCompleted;
                const hasStarted = itemProgress && itemProgress.lastPositionSeconds > 0;
                
                return (
                  <li key={lesson.id}>
                    <Link
                      to={`/belajar/lesson/${lesson.id}`}
                      className="flex items-center justify-between gap-4 p-4 hover:bg-stone-50 focus-visible:outline-none focus-visible:bg-stone-50 transition-colors group"
                    >
                      <div className="flex items-center gap-4 min-w-0 flex-1">
                        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${isCompleted ? 'bg-emerald-50 text-emerald-800' : hasStarted ? 'bg-amber-50 text-amber-600' : 'bg-stone-100 text-slate-500'} group-hover:bg-emerald-50 group-hover:text-emerald-800`}>
                          {isCompleted ? <CheckCircle2 className="h-5 w-5" /> : hasStarted ? <Play className="h-4 w-4" /> : <BookOpen className="h-4 w-4" />}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-slate-900 group-hover:text-emerald-800 transition-colors">
                            Pertemuan {lesson.sequence}: {lesson.title}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {lesson.description || 'Pilih untuk melihat materi dan kuis'}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className={`hidden sm:block text-xs font-semibold ${isCompleted ? 'text-emerald-700' : hasStarted ? 'text-amber-600' : 'text-slate-500'}`}>
                          {isCompleted ? 'Selesai' : hasStarted ? 'Berjalan' : 'Belum mulai'}
                        </span>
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
              Belum ada pertemuan untuk program ini.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
