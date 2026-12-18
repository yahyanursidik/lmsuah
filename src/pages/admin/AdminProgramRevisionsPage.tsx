/* Hallmark · genre: modern-minimal · macrostructure: Version review workbench · design-system: design.md */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useUploadsPending } from '../../lib/media-upload-state';
import { useGetIdentity, useInvalidate, useList, useOne } from '@refinedev/core';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import type { ProgramPublicationSnapshot } from '../../../shared/program-publication';
import { ErrorAlert } from '../../components/public/UIStates';
import { fetchWrapper } from '../../providers/dataProvider';
import { cacheRevisionDraft, getCachedRevisionDraft, removeCachedRevisionDraft } from '../../lib/revision-draft-cache';
import { AdminTranscriptDialog } from './AdminTranscriptDialog';
import { RevisionSnapshotEditor, type RevisionAbilities, type RevisionBook } from './RevisionSnapshotEditor';

interface Capabilities extends RevisionAbilities { programRevisions: boolean; programRevisionsReason?: string; canReviewPrograms?: boolean; canPublishPrograms?: boolean; canReviewLessons?: boolean; canPublishLessons?: boolean; canReviewQuizzes?: boolean; canPublishQuizzes?: boolean }
interface Revision { id: string; programId: string; version: number; status: string; contentHash: string; changeNote: string; submittedBy: string | null; reviewedBy: string | null; reviewNote?: string; isCurrentPublication: boolean; programStatus?: string; snapshot: ProgramPublicationSnapshot; events?: Array<{ id: string; actorId: string | null; actorName: string | null; action: string; note: string; createdAt: string }> }
const statusLabels: Record<string, string> = { capturing: 'Menyiapkan snapshot', draft: 'Draft revisi', submitted: 'Menunggu review', approved: 'Disetujui', revision_requested: 'Perlu revisi baru', published: 'Pernah diterbitkan', superseded: 'Digantikan versi baru', cancelled: 'Dibatalkan' };
const button = 'inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-50';
const field = 'mt-2 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900';
const message = (cause: unknown) => cause && typeof cause === 'object' && 'message' in cause ? String(cause.message) : 'Operasi revisi belum berhasil. Coba lagi.';

export function AdminProgramRevisionsPage() {
  const uploading = useUploadsPending();
  const { id: programId = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const selectedId = params.get('revision') || '';
  const capabilities = useOne<Capabilities>({ resource: 'program-capabilities', id: 'general' });
  const enabled = capabilities.result?.programRevisions === true;
  const revisions = useList<Revision>({ resource: 'program-revisions', filters: [{ field: 'programId', operator: 'eq', value: programId }], pagination: { mode: 'off' }, queryOptions: { enabled } });
  const detail = useOne<Revision>({ resource: 'program-revisions', id: selectedId, queryOptions: { enabled: enabled && !!selectedId } });
  const catalog = useList<RevisionBook>({ resource: 'books', pagination: { mode: 'off' }, queryOptions: { enabled } });
  const { data: identity } = useGetIdentity<{ id: string }>();
  const userId = identity?.id || '';
  const invalidate = useInvalidate();
  const [snapshot, setSnapshot] = useState<ProgramPublicationSnapshot | null>(null);
  const [changeNote, setChangeNote] = useState('');
  const [actionNote, setActionNote] = useState('');
  const [createNote, setCreateNote] = useState('');
  const [includeDrafts, setIncludeDrafts] = useState(true);
  const [dirty, setDirty] = useState(false);
  const [saving, setPending] = useState(false);
  const pending = saving || uploading;
  const [feedback, setFeedback] = useState<{ error: boolean; message: string } | null>(null);
  const [pdfLesson, setPdfLesson] = useState<string | null>(null);
  const [assetRevision, setAssetRevision] = useState(0);
  const [baseHash, setBaseHash] = useState('');
  const [source, setSource] = useState<{ key: string; hash: string; note: string } | null>(null);
  const scope = useRef({ live: true, programId, selectedId, userId });
  useLayoutEffect(() => {
    const active = { live: true, programId, selectedId, userId };
    scope.current = active;
    return () => { active.live = false; };
  }, [programId, selectedId, userId]);
  const heading = useRef<HTMLHeadingElement>(null);
  const notice = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (feedback?.error) notice.current?.focus();
  }, [feedback]);
  const record = detail.result?.id === selectedId && detail.result.programId === programId ? detail.result : undefined;
  const sourceKey = record && userId ? `${userId}:${record.id}` : '';
  // Reconcile a new server version without replacing unsaved edits on refetch.
  if (record && sourceKey && (source?.key !== sourceKey || source.hash !== record.contentHash || source.note !== record.changeNote)) {
    setSource({ key: sourceKey, hash: record.contentHash, note: record.changeNote });
    if (source?.key !== sourceKey) {
      const cached = getCachedRevisionDraft(userId, record.id);
      setBaseHash(cached?.expectedHash || record.contentHash);
      setSnapshot(cached?.snapshot || structuredClone(record.snapshot));
      setChangeNote(cached?.note || record.changeNote);
      setActionNote(cached?.actionNote || '');
      setDirty(cached ? cached.dirty !== false : false);
      setPending(false);
      setFeedback(cached ? { error: false, message: 'Perubahan yang belum disimpan dipulihkan dari memori tab ini. Simpan draft untuk menyinkronkan ke server.' } : null);
    } else if (!dirty && !pending && !actionNote) {
      setBaseHash(record.contentHash);
      setSnapshot(structuredClone(record.snapshot));
      setChangeNote(record.changeNote);
    }
  }
  useEffect(() => {
    if (sourceKey) heading.current?.focus();
  }, [sourceKey]);
  useEffect(() => {
    if (!dirty && !actionNote.trim()) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty, actionNote]);
  const remember = (value: ProgramPublicationSnapshot, note: string, changed: boolean, reviewNote: string, expectedHash = baseHash) => {
    if (!userId || !selectedId) return;
    if (changed || reviewNote.trim()) cacheRevisionDraft(userId, selectedId, { snapshot: value, expectedHash, note, actionNote: reviewNote, dirty: changed });
    else removeCachedRevisionDraft(userId, selectedId);
  };
  const select = (id: string) => {
    if (pending) return;
    if ((dirty || actionNote.trim()) && !window.confirm('Perubahan belum disimpan ke server. Buka revisi lain? Perubahan sementara tetap berada di memori tab ini.')) return;
    setFeedback(null);
    if (selectedId === id) heading.current?.focus();
    else setParams({ revision: id });
  };
  const refresh = async () => { await Promise.all([revisions.query.refetch(), ...(selectedId ? [detail.query.refetch()] : [])]); };
  const create = async (fromRevisionId?: string) => {
    if (pending || createNote.trim().length < 3) { setFeedback({ error: true, message: 'Isi alasan perubahan minimal tiga karakter sebelum membuat draft.' }); return; }
    if ((dirty || actionNote.trim()) && !window.confirm('Buat revisi baru? Perubahan belum tersimpan pada revisi sekarang tetap berada di memori tab ini.')) return;
    setPending(true); setFeedback(null);
    const origin = { programId, selectedId, userId };
    try {
      const response = await fetchWrapper('/api/program-revisions', { method: 'POST', body: JSON.stringify({ programId, note: createNote.trim(), fromRevisionId, includeDrafts }) });
      const body = await response.json();
      if (!scope.current.live || scope.current.programId !== origin.programId || scope.current.userId !== origin.userId) return;
      if (scope.current.selectedId !== origin.selectedId) { await revisions.query.refetch(); return; }
      setCreateNote(''); setParams({ revision: String(body.data.id) }); await revisions.query.refetch();
    } catch (cause) { if (scope.current.live && scope.current.programId === origin.programId && scope.current.userId === origin.userId) setFeedback({ error: true, message: message(cause) }); }
    finally { if (scope.current.live && scope.current.userId === origin.userId) setPending(false); }
  };
  const act = async (action: string) => {
    if (!record || !snapshot || pending) return;
    const note = action === 'save' ? changeNote.trim() : actionNote.trim() || (action === 'submit' ? changeNote.trim() : '');
    if (note.length < 3) { setFeedback({ error: true, message: 'Isi catatan tindakan minimal tiga karakter.' }); return; }
    if (action !== 'save' && dirty) { setFeedback({ error: true, message: 'Simpan perubahan draft sebelum menjalankan tindakan review/publikasi.' }); return; }
    if (['publish', 'restore', 'cancel'].includes(action) && !window.confirm(action === 'publish' ? 'Terbitkan tepat snapshot yang disetujui ini? Versi publik sebelumnya akan tetap tercatat dalam riwayat.' : action === 'restore' ? 'Tampilkan kembali versi publik saat ini?' : 'Batalkan revisi ini? Snapshot dan riwayat tidak dihapus.')) return;
    setPending(true); setFeedback(null);
    const origin = { programId, revisionId: record.id, userId };
    try {
      const response = await fetchWrapper(`/api/program-revisions/${record.id}`, { method: 'PATCH', body: JSON.stringify({ action, note, expectedHash: baseHash, ...(action === 'save' ? { snapshot } : {}) }) });
      const body = await response.json();
      if (!scope.current.live || scope.current.programId !== origin.programId || scope.current.selectedId !== origin.revisionId || scope.current.userId !== origin.userId) return;
      if (action === 'save') {
        setBaseHash(body.data.contentHash); setSnapshot(body.data.snapshot); setDirty(false);
        remember(body.data.snapshot, changeNote, false, actionNote, body.data.contentHash);
      } else { setActionNote(''); removeCachedRevisionDraft(userId, record.id); }
      await refresh();
      if (['publish', 'restore'].includes(action)) await Promise.all(['programs', 'lessons', 'chapters', 'series', 'quizzes', 'transcripts'].map(resource => invalidate({ resource, invalidates: ['all'] })));
      setFeedback({ error: false, message: action === 'save' ? 'Draft revisi tersimpan di server. Versi publik belum berubah.' : action === 'publish' ? 'Snapshot yang disetujui berhasil diterbitkan. Percobaan dan riwayat versi sebelumnya tetap disimpan.' : 'Tindakan revisi berhasil disimpan.' });
    } catch (cause) { if (scope.current.live && scope.current.programId === origin.programId && scope.current.selectedId === origin.revisionId && scope.current.userId === origin.userId) setFeedback({ error: true, message: message(cause) }); }
    finally { if (scope.current.live && scope.current.userId === origin.userId) setPending(false); }
  };
  const abilities = capabilities.result || { programRevisions: false };
  const authors = record?.events?.filter(event => ['create', 'save', 'submit'].includes(event.action)).map(event => event.actorId) || [];
  const ownEdits = authors.includes(userId) || record?.submittedBy === userId;
  const containsQuiz = Boolean(record?.snapshot.lessons.some(lesson => lesson.quiz?.isPublished));
  const canApprove = abilities.canReviewPrograms && abilities.canReviewLessons && (!containsQuiz || abilities.canReviewQuizzes) && !ownEdits;
  const canPublish = abilities.canPublishPrograms && abilities.canPublishLessons && (!containsQuiz || abilities.canPublishQuizzes);
  const isLoaded = Boolean(sourceKey && source?.key === sourceKey);
  const conflict = Boolean(record && isLoaded && baseHash && record.contentHash !== baseHash && dirty);
  const editing = record?.status === 'draft' && abilities.canEditPrograms && !pending && !!userId;
  const fallbackBooks = snapshot?.series.flatMap(group => group.books) || [];
  if (capabilities.query.isLoading) return <p role="status">Memeriksa alur revisi program…</p>;
  if (capabilities.query.isError) return <ErrorAlert message="Konfigurasi revisi belum dapat dimuat." onRetry={() => capabilities.query.refetch()} />;
  return <div className="space-y-5">
    <header><h2 className="text-xl font-bold text-slate-900 outline-none">Review & revisi versi program</h2><p className="mt-2 text-sm leading-6 text-slate-600">Pembaca tetap melihat versi publik selama revisi berlangsung. Peninjau lain perlu menyetujui perubahan sebelum penerbitan.</p></header>
    {!enabled ? <section className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm leading-6 text-amber-900"><h3 className="font-bold">{capabilities.result?.programRevisionsReason === 'MIGRATION_REQUIRED' ? 'Migrasi database revisi belum lengkap' : 'Revisi terpisah belum diaktifkan'}</h3><p>Anda tetap bisa menyiapkan materi dan memeriksa program melalui langkah persiapan.</p>
      <Link className="inline-flex min-h-11 items-center font-bold underline" to={'/admin/programs/' + programId + '/setup?step=review'}>Periksa kesiapan program</Link>
      <details><summary className="min-h-11 cursor-pointer py-2 font-semibold">Informasi untuk pengelola server</summary>
        Periksa hasil db:preflight, status migrasi revisi, izin penulis, peninjau dan penerbit, serta konfigurasi LMS_PROGRAM_REVISIONS_ENABLED. Halaman ini tidak menjalankan migrasi.
      </details>
    </section> : <>
      {feedback && <p ref={notice} tabIndex={-1} role={feedback.error ? 'alert' : 'status'} className={`rounded-lg border p-3 text-sm ${feedback.error ? 'border-rose-300 bg-rose-50 text-rose-800' : 'border-emerald-300 bg-emerald-50 text-emerald-900'}`}>{feedback.message}</p>}
      <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-5"><label className="block text-sm font-semibold">Alasan revisi baru<textarea aria-describedby="new-revision-hint" className={`${field} py-2`} rows={2} maxLength={2000} value={createNote} onChange={event => setCreateNote(event.target.value)} placeholder="Contoh: Lengkapi materi pertemuan dan perbarui evaluasi…" /></label>
        <p id="new-revision-hint" className="text-sm text-slate-600">Tulis minimal 3 karakter untuk membuat atau menyalin draf.</p>
        <label className="flex min-h-11 items-start gap-3 text-sm leading-6"><input className="mt-1" type="checkbox" checked={includeDrafts} onChange={event => setIncludeDrafts(event.target.checked)} />Sertakan pertemuan yang masih berupa draf saat menyalin program awal.</label><button type="button" className={button} disabled={pending || !userId || !abilities.canEditPrograms || createNote.trim().length < 3} onClick={() => void create()}>Buat draft revisi</button><p className="text-xs leading-5 text-slate-600">Gunakan “Salin ke draft baru” untuk meninjau ulang versi lama. Riwayat versi tetap tersimpan.</p></section>
      {revisions.query.isLoading && <p role="status">Memuat riwayat revisi…</p>}
      {revisions.query.isError ? <ErrorAlert message="Riwayat revisi gagal dimuat." onRetry={() => revisions.query.refetch()} /> : <section aria-label="Riwayat revisi program" className="grid gap-3 sm:grid-cols-2">{revisions.result.data.map(revision => <article key={revision.id} className={`min-w-0 rounded-lg border p-4 ${revision.id === selectedId ? 'border-emerald-600 bg-emerald-50' : 'border-slate-200 bg-white'}`}><h3 className="font-bold">Versi {revision.version}{revision.isCurrentPublication ? ' · versi publik saat ini' : ''}</h3><p className="mt-1 text-sm text-slate-600">{statusLabels[revision.status] || revision.status}</p><p className="mt-2 line-clamp-3 text-sm leading-6 text-slate-700">{revision.changeNote}</p><div className="mt-3 flex flex-wrap gap-2"><button className={button} aria-pressed={selectedId === revision.id} aria-label={`Buka versi ${revision.version}`} disabled={pending} onClick={() => select(revision.id)}>Buka versi</button><button className={button} aria-label={`Salin ke draft baru dari versi ${revision.version}`} disabled={pending || !abilities.canEditPrograms || createNote.trim().length < 3 || revision.status === 'capturing'} onClick={() => void create(revision.id)}>Salin ke draft baru</button></div></article>)}{revisions.result.data.length === 0 && !revisions.query.isLoading && <p className="text-sm text-slate-600">Belum ada revisi. Buat snapshot awal dari program yang sudah disiapkan.</p>}</section>}
      {selectedId && detail.query.isLoading && !detail.query.isError && <p role="status">Memuat snapshot revisi…</p>}
      {selectedId && !detail.query.isLoading && (detail.query.isError || !record) &&
        <div className="space-y-3">
          {detail.query.isError
            ? <ErrorAlert message="Revisi gagal dimuat atau akses ditolak." onRetry={() => detail.query.refetch()} />
            : <p role="alert">Versi ini tidak ditemukan dalam program yang dipilih.</p>}
          <button className={button} type="button" onClick={() => setParams({}, { replace: true })}>Kembali ke riwayat revisi</button>
        </div>}
      {record && snapshot && isLoaded && <section className="space-y-5 border-t border-slate-200 pt-5"><header><h3 ref={heading} tabIndex={-1} className="scroll-mt-24 text-lg font-bold">Versi {record.version} · {statusLabels[record.status] || record.status}</h3><p role="status" className="mt-2 text-sm text-slate-600">{pending ? 'Menyimpan tindakan…' : dirty ? 'Perubahan belum disimpan di server dan masih tersimpan sementara di tab ini.' : record.status === 'draft' ? 'Draft server tersimpan. Perubahan belum terlihat di publik.' : 'Snapshot ini hanya dibaca dan tidak dapat diubah setelah pengajuan.'}</p></header>
        {conflict && <div role="alert" className="rounded-lg border border-rose-300 bg-rose-50 p-3 text-sm text-rose-800">Draft server berubah sejak Anda mulai menyunting. Draft lokal dipertahankan dan tidak akan menimpa server diam-diam. <button className={`${button} mt-2`} onClick={() => { if (!window.confirm('Abaikan perubahan lokal dan muat isi draft server?')) return; removeCachedRevisionDraft(userId, record.id); setBaseHash(record.contentHash); setSnapshot(structuredClone(record.snapshot)); setChangeNote(record.changeNote); setActionNote(''); setDirty(false); }}>Muat isi server</button></div>}
        <label className="block text-sm font-semibold">Ringkasan perubahan draft<textarea disabled={!editing} className={`${field} py-2`} rows={2} maxLength={2000} value={changeNote} onChange={event => { setChangeNote(event.target.value); setDirty(true); remember(snapshot, event.target.value, true, actionNote); }} /></label>
        {catalog.query.isError && <p role="alert" className="text-sm text-amber-800">Katalog kitab belum dimuat. Rujukan yang tersimpan tetap dipertahankan; muat ulang katalog sebelum menambahkan kitab baru.</p>}
        <RevisionSnapshotEditor value={snapshot} readOnly={!editing} abilities={abilities} catalog={catalog.query.isError ? fallbackBooks : catalog.result.data} persistedLessonIds={record.snapshot.lessons.map(lesson => lesson.id)} assetRevision={assetRevision} onManagePdf={setPdfLesson} onChange={next => { setSnapshot(next); setDirty(true); remember(next, changeNote, true, actionNote); }} />
        {record.status === 'draft' && <button className={`${button} bg-emerald-50`} disabled={pending || !abilities.canEditPrograms || !dirty || changeNote.trim().length < 3 || conflict} onClick={() => void act('save')}>Simpan draft revisi</button>}
        <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-5"><h4 className="font-bold">4. Review & publikasi snapshot</h4><label className="block text-sm font-semibold">Catatan tindakan<textarea aria-describedby="revision-note-hint" rows={3} maxLength={2000} className={`${field} py-2`} value={actionNote} onChange={event => { setActionNote(event.target.value); remember(snapshot, changeNote, dirty, event.target.value); }} placeholder="Catatan pemeriksaan, alasan revisi, atau alasan publikasi…" /></label>
          <p id="revision-note-hint" className="text-sm text-slate-600">{dirty ? 'Simpan draf sebelum melanjutkan.' : record.status === 'draft' ? 'Jika dikosongkan saat pengajuan, ringkasan perubahan akan digunakan. Untuk membatalkan revisi, tulis minimal 3 karakter.' : 'Tulis minimal 3 karakter untuk menjalankan tindakan.'}</p>
          <div className="flex flex-wrap gap-2">
          {record.status === 'draft' && <button className={button} disabled={pending || dirty || !abilities.canEditPrograms || (actionNote.trim() || changeNote.trim()).length < 3} onClick={() => void act('submit')}>Ajukan review</button>}
          {record.status === 'submitted' && <><button className={button} disabled={pending || !canApprove || actionNote.trim().length < 3} onClick={() => void act('approve')}>Setujui snapshot</button><button className={button} disabled={pending || !abilities.canReviewPrograms || actionNote.trim().length < 3} onClick={() => void act('request_revision')}>Minta revisi baru</button></>}
          {record.status === 'approved' && <button className={`${button} bg-emerald-50`} disabled={pending || !canPublish || actionNote.trim().length < 3} onClick={() => void act('publish')}>Terbitkan snapshot ini</button>}
          {record.isCurrentPublication && <button className={button} disabled={pending || !abilities.canPublishPrograms || actionNote.trim().length < 3} onClick={() => void act('restore')}>Tampilkan versi publik ini</button>}
          {['capturing', 'draft', 'submitted', 'approved'].includes(record.status) && <button className={button} disabled={pending || dirty || !abilities.canEditPrograms || actionNote.trim().length < 3} onClick={() => void act('cancel')}>Batalkan revisi</button>}
        </div>{ownEdits && record.status === 'submitted' && <p className="text-sm text-amber-800">Anda tercatat sebagai penulis/penyunting revisi ini. Persetujuan memerlukan reviewer lain.</p>}<p className="text-xs leading-5 text-slate-600">Peninjau dan penerbit memerlukan izin untuk program, pertemuan, dan setiap kuis yang diterbitkan.</p></section>
        <details className="rounded-lg border border-slate-200 bg-white p-4"><summary className="flex min-h-11 cursor-pointer items-center font-semibold">Riwayat tindakan versi ini</summary><ol className="mt-3 space-y-3">{record.events?.map(event => <li key={event.id} className="rounded-lg bg-slate-50 p-3 text-sm"><p className="font-semibold">{event.actorName || 'Akun tim'} · {event.action}</p><p className="mt-1 whitespace-pre-wrap leading-6">{event.note}</p><p className="mt-1 text-xs text-slate-600">{new Date(event.createdAt).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })} WIB</p></li>)}</ol></details>
      </section>}
      {pdfLesson && <AdminTranscriptDialog lessonId={pdfLesson} onClose={() => setPdfLesson(null)} onChanged={() => setAssetRevision(value => value + 1)} />}
    </>}
  </div>;
}
