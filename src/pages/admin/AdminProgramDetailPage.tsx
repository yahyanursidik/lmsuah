/* Hallmark · pre-emit critique: P5 H5 E5 S5 R5 V4
 * Hallmark · genre: modern-minimal · macrostructure: Program summary · design-system: design.md · designed-as-app
 */
import { useAdminAccess } from './components/admin-access';
import { useList, useOne } from '@refinedev/core';
import { ArrowRight, BookOpenCheck, Files, FileQuestion, Users } from 'lucide-react';
import { Link, useOutletContext, useParams } from 'react-router-dom';
import { AppImage } from '@/components/ui/AppImage';
import { programReadiness } from '../../../shared/program-readiness';
import { ErrorAlert } from '../../components/public/UIStates';

interface ProgramSummary { id: string; coverImage?: string; category?: string; title: string; description?: string; status: 'draft' | 'published' | 'archived' }
interface EnrollmentSummary { id: string }
interface LessonSummary { id: string; status: 'draft' | 'published'; materialCount?: number; hasQuiz?: boolean }

export function AdminProgramDetailPage() {
  const { canViewEnrollments, canWriteContent } = useAdminAccess();
  const revisions = useOutletContext<{ revisionMode?: boolean } | undefined>()?.revisionMode;
  const { id } = useParams<{ id: string }>();
  const { query: programQuery, result: program } = useOne<ProgramSummary>({ resource: 'programs', id: id || '' });
  const enrollments = useList<EnrollmentSummary>({ resource: 'enrollments', queryOptions: { enabled: canViewEnrollments !== false }, filters: [{ field: 'programId', operator: 'eq', value: id }], pagination: { mode: 'off' } });
  const lessons = useList<LessonSummary>({ resource: 'lessons', filters: [{ field: 'programId', operator: 'eq', value: id }], pagination: { mode: 'off' } });
  const lessonItems = lessons.result.data;
  const isLoading = programQuery.isLoading || enrollments.query.isLoading || lessons.query.isLoading;
  const preparationPath = '/admin/programs/' + id + (revisions ? '/revisions' : '/setup');
  const curriculumPath = '/admin/programs/' + id + (revisions ? '/revisions' : '/curriculum');
  const issues = programReadiness(program || {}, lessonItems).filter(check => !check.ready);
  const metrics = [
    { label: 'Pertemuan', value: lessonItems.length, helper: `${lessonItems.filter((item) => item.status === 'published').length} sudah terbit`, icon: BookOpenCheck, href: curriculumPath },
    { label: 'Sumber materi', value: lessonItems.reduce((total, item) => total + (item.materialCount || 0), 0), helper: 'YouTube, PDF, audio, dan lainnya', icon: Files, href: curriculumPath },
    { label: 'Kuis', value: lessonItems.filter((item) => item.hasQuiz).length, helper: 'Terhubung ke pertemuan', icon: FileQuestion, href: revisions ? curriculumPath : preparationPath + '?step=evaluation' },
    ...(canViewEnrollments === false ? [] : [{ label: 'Peserta', value: enrollments.result.data.length, helper: 'Terdaftar di program', icon: Users, href: '/admin/programs/' + id + '/participants' }]),
  ];

  if (isLoading) return <div className="h-64 animate-pulse rounded-xl bg-slate-200 motion-reduce:animate-none" />;
  if (programQuery.isError || enrollments.query.isError || lessons.query.isError) return <ErrorAlert message="Ringkasan program belum dapat dimuat lengkap." onRetry={() => { void programQuery.refetch(); void enrollments.query.refetch(); void lessons.query.refetch(); }} />;

  return (
    <div className="space-y-6">
      <section className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-end sm:justify-between sm:p-6">
        {program?.coverImage && <AppImage src={program.coverImage} alt={'Sampul ' + program.title} className="h-24 w-36 shrink-0 rounded-lg object-cover" />}
        <div><h2 className="text-xl font-bold text-slate-900">Ringkasan program</h2><p className="mt-1 max-w-2xl text-sm leading-6 text-slate-500">{program?.category || 'Tanpa kategori'} · {issues.length ? 'Kesiapan publikasi perlu diperiksa.' : 'Isi program memenuhi syarat publikasi.'}</p></div>
        <Link to={curriculumPath} className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-emerald-800 px-4 text-sm font-bold text-white hover:bg-emerald-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 active:bg-emerald-700">{revisions ? "Buka revisi" : "Kelola pertemuan"} <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
      </section>

      {!revisions && issues.length > 0 && <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
        <h3 className="font-semibold">Syarat yang belum terpenuhi</h3>
        <ul className="mt-2 list-disc pl-5">{issues.map(issue => <li key={issue.key}>{issue.label}</li>)}</ul>
        <Link className="mt-2 inline-flex min-h-11 items-center font-semibold underline" to={preparationPath + '?step=review'}>Periksa kesiapan</Link>
      </div>}
      <div className="flex flex-wrap gap-2">
        {!revisions && canWriteContent !== false && <Link className="portal-button" to={preparationPath}>Edit informasi program</Link>}
        <Link className="portal-button" to={'/admin/schedules?programId=' + id}>Jadwal program</Link>
      </div>
      <section aria-label="Ringkasan isi program" className="grid grid-cols-2 gap-2 xl:grid-cols-4">
        {metrics.map((metric) => { const Icon = metric.icon; return <Link key={metric.label} className="rounded-xl border border-slate-200 bg-white p-3 hover:border-emerald-700 sm:p-4"
          to={metric.href}><div className="flex items-start justify-between gap-3"><p className="text-sm font-semibold text-slate-700">{metric.label}</p><Icon className="h-4 w-4 text-emerald-600" aria-hidden="true" /></div><p className="mt-4 text-3xl font-bold text-slate-900">{metric.value.toLocaleString('id-ID')}</p><p className="mt-1 text-xs leading-5 text-slate-500">{metric.helper}</p></Link>; })}
      </section>

      <section className="rounded-xl border border-slate-200 bg-slate-50/60 p-5 sm:p-6"><h2 className="text-base font-bold text-slate-900">Informasi umum</h2><dl className="mt-5 grid gap-5 [overflow-wrap:anywhere]"><div><dt className="text-xs font-bold uppercase tracking-wide text-slate-500">Judul</dt><dd className="mt-1 text-sm font-semibold text-slate-800">{program?.title}</dd></div><div><dt className="text-xs font-bold uppercase tracking-wide text-slate-500">Deskripsi</dt><dd className="mt-1 max-w-3xl text-sm leading-6 text-slate-700">{program?.description || 'Belum ada deskripsi program.'}</dd></div></dl></section>
    </div>
  );
}
