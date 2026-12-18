import { useAdminAccess } from './components/admin-access';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useList, useDelete, useOne } from '@refinedev/core';
import { Plus, Pencil, Trash2, BookOpen, GitPullRequest } from 'lucide-react';
import { AdminLessonForm } from './AdminLessonForm';
import { DashboardState } from '@/components/ui/DashboardState';
import { getErrorMessage } from '@/lib/error-message';
import { DirectoryPager } from './components/DirectoryPager';
import { pageSize } from '../../../shared/admin-directory';
import './admin-users.css';

interface Lesson {
  id: string;
  title: string;
  slug: string;
  programId: string;
  sequence: number;
  status: 'draft' | 'published';
  materialCount?: number;
  hasQuiz?: boolean;
}

export function AdminLessonsPage() {
  const { canWriteContent, canPublishContent } = useAdminAccess();
  const [params, setParams] = useSearchParams();
  const search = params.get('q') || '';
  const programId = params.get('programId') || '';
  const status = params.get('status') || '';
  const update = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (key !== 'page') next.delete('page');
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true, preventScrollReset: true });
  };
  const [editing, setEditing] = useState<Lesson | 'create' | null>(null);
  const [feedback, setFeedback] = useState<{ message: string; error?: boolean }>();
  const lessons = useList<Lesson>({ resource: 'lessons', pagination: { mode: 'off' }, sorters: [{ field: 'sequence', order: 'asc' }] });
  const programs = useList<{ id: string; title: string }>({ resource: 'programs', pagination: { mode: 'off' } });
  const capabilities = useOne<{ programRevisions: boolean }>({ resource: 'program-capabilities', id: 'general' });
  const revisions = capabilities.result?.programRevisions;
  const { mutate: remove, mutation } = useDelete();
  const queries = [lessons.query, programs.query, capabilities.query];
  const retry = () => queries.forEach(query => { void query.refetch(); });
  const programTitles = new Map(programs.result.data.map(item => [item.id, item.title]));
  const all = lessons.result.data;
  const filtered = all.filter(item => (!programId || item.programId === programId) && (!status || item.status === status) &&
    [item.title, item.slug, programTitles.get(item.programId)].join(' ').toLowerCase().includes(search.trim().toLowerCase()));
  const current = Math.min(Math.max(1, Math.floor(Number(params.get('page'))) || 1), Math.max(1, Math.ceil(filtered.length / pageSize)));
  const handleDelete = (item: Lesson) => {
    if (mutation.isPending || !window.confirm('Hapus pertemuan “' + item.title + '” beserta materi dan penanda waktunya?')) return;
    setFeedback(undefined);
    remove({ resource: 'lessons', id: item.id }, {
      onSuccess: () => { setFeedback({ message: 'Pertemuan “' + item.title + '” dihapus.' }); void lessons.query.refetch(); },
      onError: reason => setFeedback({ message: getErrorMessage(reason, 'Pertemuan gagal dihapus.'), error: true }),
    });
  };
  if (queries.some(query => query.isError)) return <DashboardState error="Pertemuan, program, atau alur penyuntingan belum dapat dimuat." onRetry={retry} busy={queries.some(query => query.isFetching)}/>;
  if (queries.some(query => query.isLoading)) return <DashboardState loading="Memuat daftar pertemuan…"/>;

  return <div className="program-workspace space-y-5">
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div><h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Daftar pertemuan</h1>
        <p className="mt-2 text-sm text-slate-600">{revisions ? 'Ubah isi pertemuan melalui revisi pada program terkait.' :
          'Pilih pertemuan untuk mengatur materi, transkrip, dan kuis.'}</p></div>
      {revisions || canWriteContent === false || !programs.result.data.length ?
        <Link className="portal-button" to={revisions && programId ? '/admin/programs/' + programId + '/revisions' : '/admin/programs'}>Kelola program</Link> :
        <button className="portal-button portal-button--primary" onClick={() => setEditing('create')}><Plus size={18}/>Tambah pertemuan</button>}
    </header>
    {feedback && <p role={feedback.error ? 'alert' : 'status'} className={feedback.error ? 'text-rose-800' : 'text-emerald-800'}>{feedback.message}</p>}
    <div className="directory-filters">
      <label className="flex-1">Cari pertemuan<input type="search" placeholder="Judul atau program" value={search} onChange={e => update('q', e.target.value)}/></label>
      <label className="flex-1">Program<select value={programId} onChange={e => update('programId', e.target.value)}>
        <option value="">Semua program</option>
        {programs.result.data.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
      </select></label>
      <label>Status<select value={status} onChange={e => update('status', e.target.value)}>
        <option value="">Semua status</option><option value="published">Terbit</option><option value="draft">Draf</option>
      </select></label>
      {(search || status || programId) && <button className="portal-button" onClick={() => setParams({}, { replace: true })}>Hapus filter</button>}
    </div>
    <section tabIndex={-1} className="admin-user-directory">
      <p role="status" className="p-4 font-semibold">{filtered.length} dari {all.length} pertemuan</p>
      {!filtered.length && <DashboardState empty={all.length ? 'Tidak ada pertemuan yang cocok dengan filter.' : 'Belum ada pertemuan.'}/>}
      {filtered.slice((current - 1) * pageSize, current * pageSize).map(item => {
        const path = '/admin/programs/' + item.programId + (revisions ? '/revisions' : '/curriculum?lesson=' + item.id);
        return <article key={item.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 p-4">
          <div className="min-w-0 flex-1 basis-60 [overflow-wrap:anywhere]">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
              <span className="directory-tag" data-status={item.status === 'published' ? 'active' : 'admin'}>{item.status === 'published' ? 'Terbit' : 'Draf'}</span>
              {programTitles.get(item.programId)} · Pertemuan {item.sequence}
            </div>
            <Link to={path} className="inline-flex min-h-11 items-center text-base font-bold text-emerald-900 hover:underline">{item.title}</Link>
            <p className="text-slate-600">{item.materialCount || 0} materi · {item.hasQuiz ? 'Ada kuis' : 'Belum ada kuis'}</p>
          </div>
          <div className="directory-actions">
            <Link className="portal-button" to={path}>{revisions ? <><GitPullRequest/>Buka revisi</> : <><BookOpen/>Materi & kuis</>}</Link>
            {!revisions && canWriteContent !== false && <>
              <button aria-label={'Edit ' + item.title} disabled={canPublishContent === false && item.status !== 'draft'} onClick={() => setEditing(item)}><Pencil/>Edit</button>
              <button className="directory-delete" aria-label={'Hapus ' + item.title} title="Hapus pertemuan" disabled={mutation.isPending || canPublishContent === false} onClick={() => handleDelete(item)}><Trash2/>Hapus</button>
            </>}
          </div>
        </article>;
      })}
      <DirectoryPager page={current} total={filtered.length} label="pertemuan" onChange={page => update('page', String(page))}/>
    </section>
    {editing && !revisions && <AdminLessonForm lessonId={editing === 'create' ? null : editing.id}
      initialProgramId={programId} onClose={() => setEditing(null)}
      onSuccess={() => { setFeedback({ message: 'Pertemuan berhasil disimpan.' }); void lessons.query.refetch(); }}/>}
  </div>;
}
