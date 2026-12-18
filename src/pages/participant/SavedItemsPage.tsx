import { useState } from 'react';
import { useGetIdentity } from '@refinedev/core';
import { Link, useSearchParams } from 'react-router-dom';
import { formatMarkerTime } from '../../../shared/lesson-markers';
import { Bookmark, Download, BookOpen, Clock3, FileText, Search, Trash2, Video } from 'lucide-react';
import { NoteEditor } from '@/components/ui/NoteEditor';
import { useCollectionChange } from '@/lib/useCollectionChange';
import { DashboardState } from '@/components/ui/DashboardState';
import { useParticipantPortalData } from './useParticipantPortalData';

export function SavedItemsPage() {
  const { data: identity, isLoading: accountLoading, refetch: refreshIdentity } = useGetIdentity<{ id: string }>();
  const userId = identity?.id || '';
  const { programs, lessons, isLoading, isError, refetch, isRefreshing } = useParticipantPortalData({ includeAgenda: false });
  const [params, setParams] = useSearchParams();
  const activeTab = params.get('tab') === 'catatan' ? 'notes' : 'bookmarks';
  const setActiveTab = (tab: 'bookmarks' | 'notes') => {
    const next = new URLSearchParams(params);
    if (tab === 'notes') next.set('tab', 'catatan');
    else next.delete('tab');
    setParams(next, { replace: true, preventScrollReset: true });
  };
  const collection = useCollectionChange(userId);
  const [query, setQuery] = useState('');
  if (!userId)
    return (
      <p role={accountLoading ? 'status' : 'alert'}>
        {accountLoading ? 'Memuat akun…' : <>Akun belum dapat diperiksa. <button type="button" className="dash-link" onClick={() => void refreshIdentity()}>Coba lagi</button></>}
      </p>
    );
  const { notes, bookmarks } = collection;
  const visibleBookmarks = bookmarks.filter((bookmark) => {
    const resource =
      bookmark.resourceType === 'program'
        ? programs.find((item) => item.id === bookmark.resourceId)
        : lessons.find((item) => item.id === bookmark.resourceId);
    return (resource?.title || bookmark.resourceId).toLowerCase().includes(query.trim().toLowerCase());
  });
  const visibleNotes = notes.filter((note) => {
    const lesson = lessons.find((item) => item.id === note.lessonId);
    return `${lesson?.title || ''} ${note.content}`.toLowerCase().includes(query.trim().toLowerCase());
  });

  const exportNotes = () => {
    const text = visibleNotes.map(note => {
      const title = lessons.find(item => item.id === note.lessonId)?.title || 'Pertemuan tidak tersedia';
      const time = note.timestampSeconds != null ? ' · ' + formatMarkerTime(note.timestampSeconds) : '';
      return title + time + '\n' + new Date(note.createdAt).toLocaleString('id-ID') + '\n' + note.content;
    }).join('\n\n──────────\n\n');
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'catatan-belajar.txt';
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="space-y-6 break-words">
      <header>
        <h1 className="break-words text-2xl font-bold tracking-tight text-slate-950">Tersimpan & Catatan</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
          {collection.sync ? 'Koleksi baru tersimpan di akun Anda. Catatan lama di perangkat ini tetap lokal.' : 'Koleksi demo tersimpan di browser ini.'}
        </p>
        {activeTab === 'notes' && visibleNotes.length > 0 && !collection.loading && !isLoading &&
          <button type="button" className="dash-link mt-2" onClick={exportNotes}>
            <Download size={16} aria-hidden="true" /> Unduh {visibleNotes.length} catatan (.txt)
          </button>}
      </header>
      <section className="rounded-xl border border-stone-200 bg-white p-3">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-stone-100 p-1 sm:w-auto">
            {(
              [
                ['bookmarks', `Tersimpan (${bookmarks.length})`, Bookmark],
                ['notes', `Catatan (${notes.length})`, FileText],
              ] as const
            ).map(([value, label, Icon]) => (
              <button
                key={value}
                type="button"
                onClick={() => setActiveTab(value)}
                aria-pressed={activeTab === value}
                className={`inline-flex min-h-11 items-center justify-center gap-1 rounded-md px-1 sm:px-4 text-xs font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 ${activeTab === value ? 'bg-white text-emerald-900 shadow-xs' : 'text-slate-500 hover:text-slate-900'}`}
              >
                <Icon className="h-4 w-4" /> {label}
              </button>
            ))}
          </div>
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">Cari koleksi</span>
            <Search className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
            <input type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Cari dalam koleksi"
              className="min-h-11 w-full rounded-lg border border-stone-300 bg-stone-50 pl-10 pr-3 text-sm outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20"
            />
          </label>
        </div>
      </section>
      {collection.error && <p role="alert" className="text-rose-800">{collection.error} <button className="min-h-11 font-bold underline" onClick={() => void collection.refresh()}>Muat ulang koleksi</button></p>}
      {isError && <DashboardState error="Gagal memuat judul dari katalog. Koleksi tetap tersedia." busy={isRefreshing} onRetry={refetch} />}
      {isLoading || collection.loading ? <DashboardState loading="Memuat koleksi…" /> : collection.error && !(activeTab === "bookmarks" ? bookmarks : notes).length ? null : query.trim() && !(activeTab === 'bookmarks' ? visibleBookmarks : visibleNotes).length ?
        <div className="py-6 text-center"><p role="status">Tidak ada hasil untuk “{query}”.</p>
          <button className="portal-button mt-3" onClick={() => setQuery('')}>Hapus pencarian</button></div> : activeTab === 'bookmarks' ? (
        visibleBookmarks.length > 0 ? (
          <div className="grid gap-4 lg:grid-cols-2">
            {visibleBookmarks.map((bookmark) => {
              const program =
                bookmark.resourceType === 'program'
                  ? programs.find((item) => item.id === bookmark.resourceId)
                  : undefined;
              const lesson =
                bookmark.resourceType === 'lesson'
                  ? lessons.find((item) => item.id === bookmark.resourceId)
                  : undefined;
              const title = program?.title || lesson?.title || (isError ? 'Judul belum dimuat' : 'Konten tidak lagi tersedia');
              const href = program
                ? `/belajar/katalog/${program.slug || program.id}`
                : lesson
                  ? `/belajar/lesson/${lesson.id}`
                  : undefined;
              const Icon = bookmark.resourceType === 'program' ? BookOpen : Video;
              return (
                <article
                  key={bookmark.id}
                  className="flex min-w-0 flex-col rounded-xl border border-stone-200 bg-white p-5"
                >
                  <div className="flex items-start gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-800">
                      <Icon className="h-5 w-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
                        {bookmark.resourceType === 'program' ? 'Program' : 'Pertemuan'}
                      </p>
                      <h2 className="mt-1 break-words text-sm font-bold text-slate-900">{title}</h2>
                      <p className="mt-2 text-xs text-slate-500">
                        Disimpan {new Date(bookmark.createdAt).toLocaleDateString('id-ID')}
                      </p>
                    </div>
                  </div>
                  <div className="mt-5 flex gap-2 border-t border-stone-200 pt-4">
                    {href && <Link
                      to={href}
                      className="inline-flex min-h-11 flex-1 items-center justify-center rounded-lg bg-slate-900 px-3 text-xs font-bold text-white hover:bg-slate-800"
                    >
                      Buka kembali
                    </Link>}
                    <button
                      type="button"
                      disabled={collection.saving}
                      onClick={() => void collection.setBookmark(bookmark.resourceType, bookmark.resourceId, false)}
                      aria-label={`Hapus ${title} dari tersimpan`}
                      className="flex h-11 w-11 items-center justify-center rounded-lg text-rose-700 hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <Empty
            icon={Bookmark}
            title="Belum ada konten tersimpan"
            helper="Gunakan ikon bookmark pada program atau pertemuan agar mudah ditemukan kembali."
            action="Jelajahi program"
            href="/belajar/katalog"
          />
        )
      ) : visibleNotes.length > 0 ? (
        <div className="space-y-3">
          {visibleNotes.map((note) => {
            const lesson = lessons.find((item) => item.id === note.lessonId);
            return (
              <article key={note.id} className="rounded-xl border border-stone-200 bg-white p-5">
                <div className="flex items-start gap-3">
                  <FileText className="mt-0.5 h-5 w-5 shrink-0 text-emerald-800" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <h2 className="text-sm font-bold text-slate-900">
                          {lesson?.title || (isError ? 'Judul belum dimuat' : 'Pertemuan tidak lagi tersedia')}
                        </h2>
                        <p className="mt-1 text-xs text-slate-500">
                          {new Date(note.createdAt).toLocaleString('id-ID')}
                          {collection.isLocal(note.id) && <span> · Di perangkat ini</span>}
                          {note.timestampSeconds != null && (
                            <span className="ml-2 inline-flex items-center gap-1">
                              <Clock3 className="h-3 w-3" /> {formatMarkerTime(note.timestampSeconds)}
                            </span>
                          )}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={collection.saving}
                        onClick={() => { if (window.confirm('Hapus catatan ini?')) void collection.removeNote(note); }}
                        aria-label="Hapus catatan"
                        className="flex h-11 w-11 shrink-0 items-center justify-center self-end rounded-lg text-rose-700 hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600 sm:self-auto"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <NoteEditor key={userId + note.id} note={note} onSave={collection.editNote} busy={collection.saving} />
                    {lesson && (
                      <Link
                        to={'/belajar/lesson/' + lesson.id + '?tab=catatan' + (note.timestampSeconds != null ? '&t=' + note.timestampSeconds : '')}
                        className="mt-4 inline-flex min-h-11 items-center whitespace-nowrap rounded-lg border border-stone-300 px-3 text-xs font-bold text-slate-700 hover:bg-stone-100"
                      >
                        Buka pertemuan
                      </Link>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <Empty
          icon={FileText}
          title="Belum ada catatan privat"
          helper="Catatan yang dibuat ketika menyimak pertemuan akan terkumpul di sini."
          action="Buka kajian saya"
          href="/belajar"
        />
      )}
    </div>
  );
}

function Empty({
  icon: Icon,
  title,
  helper,
  action,
  href,
}: {
  icon: typeof Bookmark;
  title: string;
  helper: string;
  action: string;
  href: string;
}) {
  return (
    <section className="rounded-2xl border border-dashed border-stone-300 bg-white px-5 py-12 text-center">
      <Icon className="mx-auto h-7 w-7 text-slate-400" />
      <h2 className="mt-3 text-base font-bold text-slate-900">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">{helper}</p>
      <Link
        to={href}
        className="mt-4 inline-flex min-h-11 items-center justify-center whitespace-nowrap rounded-lg bg-emerald-700 px-4 text-sm font-bold text-white hover:bg-emerald-800"
      >
        {action}
      </Link>
    </section>
  );
}
