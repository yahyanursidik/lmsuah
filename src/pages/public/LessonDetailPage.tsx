import { useState, useRef, useEffect } from 'react';
import { useParams, Link, useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { useOne, useList, useGetIdentity } from '@refinedev/core';
import { SEOHead } from '../../components/public/SEOHead';
import { LoadingSkeleton, ErrorAlert } from '../../components/public/UIStates';
import { DataLoading } from '../../components/ui/DataLoading';
import { getErrorMessage } from '../../lib/error-message';
import { QuizComponent } from '../../components/public/QuizComponent';
import { MaterialViewer } from '../../components/material/MaterialViewer';
import { useLearningData } from '../../lib/useLearningData';
import { useDialog } from '@/components/ui/useDialog';
import { accessPath } from '@/lib/access-path';
import { readPreferences } from '@/lib/learning-preferences';
import { agendaDateText } from '@/lib/public-discovery';
import { useCollectionChange } from '@/lib/useCollectionChange';
import { LearningSyncNotice } from '../../components/ui/LearningSyncNotice';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  BookOpen,
  AlertCircle,
  List,
  CheckCircle2,
  Video,
  FileAudio,
  Link2,
  Bookmark,
  FileText,
  Plus,
  Trash2,
  ExternalLink,
  Search,
  X,
  ChevronDown,
} from 'lucide-react';
import { NoteEditor } from '@/components/ui/NoteEditor';
import { isWebLink } from '../../../shared/web-link';

const lessonTabs = ['ringkasan', 'catatan', 'video', 'materi', 'kuis'];
const materialLabel = (type: string) => ({ youtube: 'Video YouTube', link: 'Tautan', drive: 'Google Drive', audio: 'Audio' } as Record<string, string>)[type] || type;

interface LessonMarker {
  id: string;
  videoId?: string;
  timestamp: number;
  title: string;
  description?: string;
}

interface LessonItem {
  id: string;
  title: string;
  slug: string;
  sequence: number;
  date?: string;
  description?: string;
  status: 'draft' | 'published';
  programId?: string;
  materials?: { id: string; type: string; url: string; filename?: string; duration?: string; isDownloadable?: boolean; downloadUrl?: string; requiresAuth?: boolean }[];
  quiz?: { id: string; title: string; description: string; passingScore: number; maxAttempts: number };
  markers?: LessonMarker[];
}

function parseNoteTime(value: string) {
  const match = /^(\d{1,3}):([0-5]\d)(?::([0-5]\d))?$/.exec(value.trim());
  if (!match) return null;
  const seconds = match[3] ? Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3])
    : Number(match[1]) * 60 + Number(match[2]);
  return seconds <= 604800 ? seconds : null;
}

function formatTimestamp(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function LessonDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data: identity } = useGetIdentity<{ id: string }>();
  return <LessonContent key={JSON.stringify([id, identity?.id])} id={id} userId={identity?.id || ''} />;
}

function LessonContent({ id, userId }: { id?: string; userId: string }) {
  const navigate = useNavigate();
  const location = useLocation();
  const participant = location.pathname.startsWith('/belajar');
  const catalog = participant ? '/belajar/katalog' : '/programs';
  const loginPath = accessPath('/login', location.pathname + location.search);
  const collection = useCollectionChange(userId);
  const learning = useLearningData(userId);
  const saveProgress = learning.saveProgress;

  const [activeMarker, setActiveMarker] = useState<string | null>(null);
  const [params, setParams] = useSearchParams();
  const selectedTab = lessonTabs.indexOf(params.get('tab') || '');
  const initialTime = Number(params.get('t') ?? -1);
  const tabsRef = useRef<HTMLDivElement>(null);
  const setIsTabActive = (index: number) => {
    const next = new URLSearchParams(params);
    if (index) next.set('tab', lessonTabs[index]!);
    else next.delete('tab');
    setParams(next, { replace: true, preventScrollReset: true });
  };
  const [seekPosition, setStartAt] = useState<number>();
  const [noteTime, setNoteTime] = useState<string>();
  const [newNoteText, setNewNoteText] = useState('');
  const [activeMaterialId, setActiveMaterialId] = useState<string | null>(null);
  const [isMeetingDrawerOpen, setIsMeetingDrawerOpen] = useState(false);
  const { ref: drawerRef, close: closeDrawer } = useDialog({ open: isMeetingDrawerOpen, onClose: () => setIsMeetingDrawerOpen(false) });
  const [meetingSearchQuery, setMeetingSearchQuery] = useState('');
  const [meetingFilter, setMeetingFilter] = useState<'all' | 'completed' | 'uncompleted'>('all');
  const viewerRef = useRef<HTMLDivElement>(null);

  const { query: lessonQuery, result: lesson } = useOne<LessonItem>({
    resource: 'lessons',
    id: id || '',
    meta: { audience: 'public' },
    queryOptions: { enabled: !!id, placeholderData: undefined },
  });
  const { result: systemSettings } = useOne<{ id: string; allowPdfDownload?: boolean }>({ resource: 'settings', id: 'general' });
  const isLoading = lessonQuery?.isLoading ?? false;
  const isError = lessonQuery?.isError ?? false;
  const refetch = lessonQuery?.refetch ?? (() => {});

  const isTabActive = selectedTab < 0 || (selectedTab === 4 && !lesson?.quiz) ? 0 : selectedTab;
  useEffect(() => {
    if (lesson?.id && isTabActive > 0) tabsRef.current?.scrollIntoView?.({ block: 'start' });
  }, [lesson?.id, isTabActive]);
  const progress = learning.progress.find(item => item.lessonId === lesson?.id);
  const completed = new Set(learning.progress.filter(item => item.isCompleted).map(item => item.lessonId));
  const isCompleted = !!progress?.isCompleted;
  const startAt = seekPosition ?? (Number.isInteger(initialTime) && initialTime >= 0 && initialTime <= 604800
    ? initialTime : progress?.lastPositionSeconds ?? 0);
  const bookmarked = !!lesson?.id && collection.bookmarked('lesson', lesson.id);
  const notes = lesson?.id ? collection.notes.filter(note => note.lessonId === lesson.id) : [];

  // Do not infer watched time from wall-clock time: an embedded player may be
  // paused. Persist explicit seek positions and completion only.

  // Seek to marker
  const seekTo = (seconds: number, markerId: string) => {
    const target = markerId ? activeYoutube : youtubeVideo;
    if (!target) return;
    setActiveMaterialId(target.id || target.url);
    if (!newNoteText.trim()) setNoteTime(undefined);
    setStartAt(seconds);
    setActiveMarker(markerId);
    viewerRef.current?.scrollIntoView?.({ block: 'start' });
    if (target === youtubeVideo && lesson?.id && userId) void saveProgress(lesson.id, { lastPositionSeconds: Math.floor(seconds) });
  };

  const handleToggleCompletion = async () => {
    if (!userId) return navigate(loginPath);
    if (!lesson?.id || learning.pending) return;
    const saved = await saveProgress(lesson.id, { isCompleted: !isCompleted });
    if (saved && !isCompleted && nextLesson && !lesson.quiz && !newNoteText.trim() && readPreferences(userId).autoplay) {
      navigate((location.pathname.startsWith('/belajar') ? '/belajar/lesson/' : '/lesson/') + nextLesson.id);
    }
  };

  const handleToggleBookmark = () => {
    if (!userId) return navigate(loginPath);
    if (lesson?.id) void collection.setBookmark('lesson', lesson.id, !bookmarked);
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNoteText.trim() || !lesson?.id || !userId || collection.blocked) return;
    if (invalidNoteTime) return;
    if (await collection.createNote(lesson.id, newNoteText.trim(), timestamp)) {
      setNewNoteText('');
      setNoteTime(undefined);
    }
  };

  // Fetch sibling lessons
  const { query: siblingQuery, result: siblingsResult } = useList<LessonItem>({
    resource: 'lessons',
    pagination: { mode: 'off' },
    filters: lesson?.programId ? [{ field: 'programId', operator: 'eq', value: lesson.programId }] : [],
    sorters: [{ field: 'sequence', order: 'asc' }],
    queryOptions: { enabled: !!lesson?.programId },
    meta: { audience: 'public' },
  });

  const siblings = (siblingsResult?.data || []).filter(item => item.status === 'published' && item.programId === lesson?.programId);
  const currentIndex = siblings.findIndex((s: LessonItem) => s.id === lesson?.id);
  const prevLesson = currentIndex > 0 ? siblings[currentIndex - 1] : null;
  const nextLesson = currentIndex >= 0 && currentIndex < siblings.length - 1 ? siblings[currentIndex + 1] : null;

  // ── Loading / Error / Empty States ──
  if (isLoading) {
    return (
      <div className="container mx-auto max-w-7xl px-4 py-12 space-y-6">
        <SEOHead title="Memuat Materi..." />
        <DataLoading compact label="Memuat pertemuan dan materi…" />
        <LoadingSkeleton count={3} />
      </div>
    );
  }

  if (isError && !lesson && ![403, 404].includes(lessonQuery.error?.statusCode || 0)) {
    return (
      <div className="container mx-auto max-w-7xl px-4 py-12">
        <SEOHead title="Gagal Memuat Materi" />
        <ErrorAlert message={getErrorMessage(lessonQuery?.error, 'Gagal memuat materi dari server.')} onRetry={() => refetch()} />
      </div>
    );
  }

  if (!lesson) {
    return (
      <div className="container mx-auto max-w-7xl px-4 py-12 text-center">
      <SEOHead title="Materi Tidak Ditemukan" />
        <div className="py-16 space-y-4">
          <BookOpen size={40} className="mx-auto text-emerald-800" />
          <h1 className="text-2xl font-bold text-slate-900">Materi Tidak Ditemukan</h1>
          <p className="text-slate-600">Materi yang Anda cari tidak tersedia.</p>
          <Link to={catalog} className="inline-flex px-6 py-2.5 bg-emerald-900 text-white rounded-xl font-semibold">Kembali ke katalog</Link>
        </div>
      </div>
    );
  }

  const materials = lesson.materials || [];
  const youtubeVideo = materials.find(m => m.type === 'youtube');
  const activeMaterial = materials.find((material) => (material.id || material.url) === activeMaterialId) || youtubeVideo || materials[0];
  const activeMaterialIndex = materials.findIndex((m) => (m.id || m.url) === (activeMaterial?.id || activeMaterial?.url));
  const activeYoutube = activeMaterial?.type === 'youtube' ? activeMaterial : youtubeVideo;
  const markers = activeYoutube ? (lesson.markers || []).filter(marker =>
    marker.videoId ? marker.videoId === activeYoutube.id : activeYoutube === youtubeVideo) : [];
  const noteTimeValue = noteTime ?? (activeMaterial === youtubeVideo && startAt > 0 ? formatTimestamp(startAt) : '');
  const timestamp = youtubeVideo && noteTimeValue.trim() ? parseNoteTime(noteTimeValue) : null;
  const invalidNoteTime = !!youtubeVideo && !!noteTimeValue.trim() && timestamp === null;

  const handleSelectMaterial = (mat?: { id?: string; type: string; url: string; filename?: string; duration?: string }) => {
    if (!mat) return;
    if (mat.url !== activeMaterial?.url) {
      setActiveMaterialId(mat.id || mat.url);
      setActiveMarker(null);
      setStartAt(mat === youtubeVideo ? undefined : 0);
    }
    requestAnimationFrame(() => viewerRef.current?.scrollIntoView?.({ block: 'start' }));
  };

  const filteredSiblings = siblings.filter((s: LessonItem) => {
    const matchesSearch = `${s.sequence} ${s.title} ${s.description || ''}`.toLowerCase().includes(meetingSearchQuery.toLowerCase());
    const isComp = completed.has(s.id);
    if (meetingFilter === 'completed') return matchesSearch && isComp;
    if (meetingFilter === 'uncompleted') return matchesSearch && !isComp;
    return matchesSearch;
  });

  return (
    <div className="min-h-screen break-words pb-8">
      <SEOHead title={lesson.title} description={lesson.description} />

      <div className={'container mx-auto max-w-7xl space-y-4 sm:space-y-6' + (participant ? '' : ' px-4 sm:px-6 lg:px-8 py-5')}>
        <LearningSyncNotice {...learning} />
        {collection.error && <p role="alert" className="text-rose-800">{collection.error} <button className="min-h-11 underline" onClick={() => void collection.refresh()}>Muat ulang koleksi</button></p>}
        {siblingQuery?.isError && <ErrorAlert message="Daftar pertemuan belum bisa dimuat." onRetry={() => void siblingQuery.refetch()} />}

        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <Link to={lesson.programId ? catalog + '/' + encodeURIComponent(lesson.programId) : catalog} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-emerald-800 hover:underline">
                <ChevronLeft size={16} aria-hidden="true" /> {lesson.programId ? 'Kurikulum' : 'Program kajian'}
              </Link>
              <span className="rounded-md bg-stone-100 px-2.5 py-0.5 text-xs font-bold text-slate-800 border border-stone-200">
                Pertemuan #{lesson.sequence}
              </span>
              {lesson.date && (
                <time dateTime={lesson.date} className="text-xs text-slate-600">{agendaDateText(lesson.date)}</time>
              )}
              {activeYoutube?.duration && (
                <span className="flex items-center gap-1 text-xs text-slate-500">
                  <Clock size={12} />
                  {activeYoutube.duration}
                </span>
              )}
            </div>
            <h1 className="text-[1.5rem] sm:text-3xl font-bold tracking-tight text-slate-950 leading-tight [overflow-wrap:anywhere]">
              {lesson.title}
            </h1>
          </div>

          {/* Action Buttons: Mark Complete & Bookmark */}
          <div className="flex shrink-0 flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={collection.blocked} onClick={handleToggleBookmark}
              aria-pressed={bookmarked}
              aria-label={bookmarked ? 'Hapus bookmark materi' : 'Simpan bookmark materi'}
              className={`flex size-11 items-center justify-center rounded-xl border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 ${
                bookmarked
                  ? 'bg-amber-500 text-black border-amber-400 shadow-xs'
                  : 'bg-white text-stone-600 border-stone-300 hover:bg-stone-100'
              }`}
              title={bookmarked ? 'Hapus Bookmark' : 'Simpan Bookmark'}
            >
              <Bookmark size={18} className={bookmarked ? 'fill-black' : ''} />
            </button>

            <button
              type="button"
              onClick={handleToggleCompletion}
              aria-pressed={isCompleted}
              disabled={learning.loading || learning.pending || !!learning.error}
              aria-busy={learning.pending}
              className={`flex min-h-11 items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-colors border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 ${
                isCompleted
                  ? 'bg-emerald-800 text-white border-emerald-700 shadow-xs'
                  : 'bg-white text-slate-700 border-stone-300 hover:bg-emerald-50'
              }`}
            >
              <CheckCircle2 size={16} className={isCompleted ? 'text-emerald-300' : 'text-stone-600'} />
              <span>{learning.pending ? 'Menyimpan progres…' : isCompleted ? 'Selesai Disimak' : 'Tandai Selesai'}</span>
            </button>
          </div>
        </div>

        {/* Quick Meeting Jump & Selector Bar (User-friendly navigation for many meetings) */}
        {siblings.length > 1 && (
          <div className="min-w-0 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setIsMeetingDrawerOpen(true)}
                aria-haspopup="dialog"
                className="inline-flex min-h-11 items-center justify-center gap-2 bg-emerald-900 hover:bg-emerald-800 text-white text-sm font-semibold px-3 py-2 rounded-lg transition-colors"
              >
                <List size={16} />
                <span>Daftar Semua Pertemuan ({siblings.length})</span>
                <ChevronDown size={14} className="text-emerald-300" />
              </button>
              {userId && !learning.loading && !learning.error && <p className="text-xs font-semibold text-emerald-900">
                {siblings.filter(item => completed.has(item.id)).length} dari {siblings.length} pertemuan selesai
              </p>}
            </div>

            {/* Quick Horizontal Jump List for Meetings */}
            <div className="hidden gap-2 overflow-x-auto rounded-xl bg-emerald-950 p-3 sm:flex lg:hidden">
              {siblings.map((s: LessonItem) => {
                const isActive = s.id === lesson.id;
                const isComp = completed.has(s.id);

                return (
                  <Link
                    key={s.id}
                    to={location.pathname.startsWith('/belajar') ? `/belajar/lesson/${s.id}` : `/lesson/${s.id}`}
                    aria-current={isActive ? 'page' : undefined}
                    className={`flex min-h-11 items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold shrink-0 transition-colors ${
                      isActive
                        ? 'bg-amber-400 text-slate-950 font-bold shadow-xs scale-[1.02]'
                        : 'bg-emerald-900/70 text-emerald-100 hover:bg-emerald-800 hover:text-white'
                    }`}
                  >
                    <span className={`w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-bold ${
                      isActive ? 'bg-slate-950 text-amber-400' : 'bg-emerald-800 text-emerald-200'
                    }`}>
                      {s.sequence}
                    </span>
                    <span className="break-words max-w-[140px] sm:max-w-[180px]">{s.title}</span>
                    {isComp && !isActive && <CheckCircle2 size={12} className="text-emerald-400 shrink-0" />}
                  </Link>
                );
              })}
            </div>
          </div>
        )}

        {/* All Meetings Modal Drawer */}
        {isMeetingDrawerOpen && (
          <div className="fixed inset-0 z-[150] bg-slate-950/70 flex justify-center items-end sm:items-center sm:p-4" onClick={event => { if (event.target === event.currentTarget) closeDrawer(); }}>
            <div ref={drawerRef} role="dialog" aria-modal="true" aria-label="Daftar pertemuan kajian" tabIndex={-1} className="bg-white w-full max-w-2xl rounded-t-3xl sm:rounded-2xl shadow-2xl max-h-[90dvh] flex flex-col overflow-y-auto">
              
              {/* Drawer Header */}
              <div className="p-4 sm:p-5 border-b border-stone-200 flex items-center justify-between bg-stone-50">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 bg-emerald-100 text-emerald-900 rounded-xl">
                    <List size={20} />
                  </div>
                  <div>
                    <h2 className="font-bold text-slate-900 text-base sm:text-lg">
                      Daftar Pertemuan Kajian
                    </h2>
                    <p className="text-xs text-stone-500">
                      Pilih pertemuan untuk mulai menyimak materi ({siblings.length} pertemuan tersedia)
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={closeDrawer}
                  aria-label="Tutup daftar pertemuan"
                  className="p-3 text-stone-500 hover:text-stone-700 hover:bg-stone-200/60 rounded-xl transition-colors"
                >
                  <X size={20} />
                </button>
              </div>

              {/* Drawer Search & Filter Bar */}
              <div className="p-4 border-b border-stone-100 bg-white space-y-3">
                <div className="relative">
                  <Search size={16} className="absolute left-3.5 top-3 text-stone-600" />
                  <input
                    type="text"
                    value={meetingSearchQuery}
                    aria-label="Cari nomor atau judul pertemuan"
                    onChange={(e) => setMeetingSearchQuery(e.target.value)}
                    placeholder="Cari nomor atau judul"
                    className="min-h-11 w-full pl-10 pr-10 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-emerald-800 focus:bg-white"
                  />
                  {meetingSearchQuery && (
                    <button
                      onClick={() => setMeetingSearchQuery('')}
                      aria-label="Hapus pencarian"
                      className="absolute right-0 top-0 p-3 text-stone-500 hover:text-slate-600"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>

                {/* Filter Pills */}
                <div role="group" aria-label="Filter pertemuan" className="flex flex-wrap gap-1.5 text-xs">
                  {[
                    { key: 'all', label: 'Semua' },
                    { key: 'completed', label: 'Selesai' },
                    { key: 'uncompleted', label: 'Belum selesai' },
                  ].map((f) => (
                    <button
                      key={f.key}
                      aria-pressed={meetingFilter === f.key}
                      onClick={() => setMeetingFilter(f.key as 'all' | 'completed' | 'uncompleted')}
                      className={`min-h-11 px-2 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        meetingFilter === f.key
                          ? 'bg-emerald-950 text-emerald-300 font-bold'
                          : 'bg-stone-100 text-slate-600 hover:bg-stone-200'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Drawer Meetings Scroll List */}
              <div className="p-4 overflow-y-auto space-y-2 flex-1 min-h-36 max-h-[50vh]">
                {filteredSiblings.length === 0 ? (
                  <div className="py-8 text-center text-xs text-stone-600 italic">
                    <p role="status">Tidak ada pertemuan yang sesuai dengan filter ini.</p>
                    <button type="button" className="dash-link" onClick={() => { setMeetingSearchQuery(''); setMeetingFilter('all'); }}>Hapus filter</button>
                  </div>
                ) : (
                  filteredSiblings.map((s: LessonItem) => {
                    const isActive = s.id === lesson.id;
                    const isComp = completed.has(s.id);

                    return (
                      <Link
                        key={s.id}
                        to={location.pathname.startsWith('/belajar') ? `/belajar/lesson/${s.id}` : `/lesson/${s.id}`}
                        aria-current={isActive ? "page" : undefined}
                        onClick={() => setIsMeetingDrawerOpen(false)}
                        className={`flex items-center justify-between p-3.5 rounded-xl border text-xs transition-all ${
                          isActive
                            ? 'bg-emerald-50 border-emerald-600 font-bold shadow-xs'
                            : 'bg-white border-stone-200 hover:border-stone-300 hover:bg-stone-50'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${
                            isActive
                              ? 'bg-emerald-900 text-white'
                              : 'bg-stone-100 text-slate-700'
                          }`}>
                            #{s.sequence}
                          </div>
                          <div className="min-w-0">
                            <h3 className={`text-sm break-words ${isActive ? 'font-bold text-emerald-950' : 'font-semibold text-slate-900'}`}>
                              {s.title}
                            </h3>
                            {s.description && (
                              <p className="text-xs text-stone-600 break-words mt-0.5">{s.description}</p>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0 ml-2">
                          {isComp ? (
                            <span className="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-1 rounded-md flex items-center gap-1">
                              <CheckCircle2 size={12} /> Selesai
                            </span>
                          ) : isActive ? (
                            <span className="bg-emerald-900 text-white text-[10px] font-bold px-2 py-1 rounded-md">
                              Sedang Dibuka
                            </span>
                          ) : (
                            <span className="text-stone-600 text-[10px] font-medium hover:text-slate-700">
                              Buka &rarr;
                            </span>
                          )}
                        </div>
                      </Link>
                    );
                  })
                )}
              </div>

              {/* Drawer Footer */}
              <div className="p-3 bg-stone-50 border-t border-stone-200 text-center text-xs text-stone-500">
                Menampilkan {filteredSiblings.length} dari {siblings.length} pertemuan
              </div>
            </div>
          </div>
        )}

        {/* Desktop Layout: Video Left + Markers Right */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

          {/* Video Player Column */}
          <div className="min-w-0 lg:col-span-2 space-y-4">

            {materials.length > 1 && <div className="flex min-w-0 items-center gap-2">
              <button type="button" className="portal-icon-button" disabled={activeMaterialIndex <= 0} aria-label="Materi sebelumnya"
                onClick={() => handleSelectMaterial(materials[activeMaterialIndex - 1])}><ChevronLeft size={18}/></button>
              <label className="min-w-0 flex-1"><span className="sr-only">Materi pertemuan</span>
                <select value={activeMaterialIndex} onChange={event => handleSelectMaterial(materials[Number(event.target.value)])}
                  className="min-h-11 w-full rounded-lg border border-stone-300 bg-white px-2 text-sm font-semibold">
                  {materials.map((item, index) => <option key={item.id || index} value={index}>{index + 1}/{materials.length} · {item.filename || materialLabel(item.type)}</option>)}
                </select>
              </label>
              <button type="button" className="portal-icon-button" disabled={activeMaterialIndex >= materials.length - 1} aria-label="Materi berikutnya"
                onClick={() => handleSelectMaterial(materials[activeMaterialIndex + 1])}><ChevronRight size={18}/></button>
            </div>}

            {/* Primary material viewer */}
            {activeMaterial ? (
              <div ref={viewerRef} className="scroll-mt-24">
                <MaterialViewer material={activeMaterial}
                  playVideo={activeMarker !== null || (params.get('tab') === 'catatan' && initialTime >= 0 && initialTime <= 604800 && Number.isInteger(initialTime))}
                  startAtSeconds={activeMaterial.type === 'youtube' ? startAt : 0} allowDownload={systemSettings?.allowPdfDownload !== false} />
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center w-full rounded-2xl bg-slate-100 border-2 border-dashed border-slate-300 text-slate-500 py-16 space-y-4">
                <AlertCircle size={48} className="text-slate-400" />
                <div className="text-center space-y-1">
                  <h2 className="font-bold text-slate-700 text-lg">Video Belum Tersedia</h2>
                  <p className="text-sm max-w-xs">
                    Rekaman untuk pertemuan ini sedang diproses atau belum diunggah. Silakan periksa kembali nanti.
                  </p>
                </div>
              </div>
            )}

            {/* Tabs for Summary & Private Notes */}
            <div ref={tabsRef} className="scroll-mt-20 rounded-xl border border-stone-200 bg-white p-3 sm:p-5 space-y-4">
              <div role="group" aria-label="Bagian pertemuan" className="flex flex-wrap gap-1 border-b border-stone-200 pb-2">
                {[
                  { label: 'Ringkasan', icon: BookOpen },
                  { label: `Catatan Saya (${notes.length})`, icon: FileText },
                  { label: 'Daftar Isi Video', icon: List },
                  { label: `Semua Materi (${materials.length})`, icon: Bookmark },
                  ...(lesson.quiz ? [{ label: 'Kuis Evaluasi', icon: AlertCircle }] : []),
                ].map((tab, i) => {
                  const Icon = tab.icon;
                  return (
                    <button
                      key={i}
                      onClick={() => setIsTabActive(i)}
                      aria-pressed={isTabActive === i}
                      className={`flex min-h-11 items-center gap-1.5 px-2 py-2 text-xs font-semibold rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 ${
                        isTabActive === i
                          ? 'bg-emerald-950 text-emerald-300 font-bold'
                          : 'text-stone-600 hover:bg-stone-100'
                      }`}
                    >
                      <Icon size={14} />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Tab 0: Ringkasan */}
              {isTabActive === 0 && (
                <div className="text-sm text-slate-700 leading-relaxed space-y-2">
                  <p>{lesson.description || 'Belum ada ringkasan tertulis untuk pertemuan ini.'}</p>
                </div>
              )}

              {/* Tab 1: Catatan Privat Peserta */}
              {isTabActive === 1 && !userId && <Link className="inline-flex min-h-11 items-center font-semibold text-emerald-800 underline" to={accessPath('/login', location.pathname + '?tab=catatan')}>Masuk untuk membuat catatan</Link>}
              {isTabActive === 1 && userId && (
                <div className="space-y-4">
                  <form onSubmit={handleAddNote} className="space-y-2">
                    <label htmlFor="new-note" className="text-sm font-bold">Catatan baru</label>
                    <textarea
                      id="new-note" maxLength={8000} disabled={collection.saving}
                      rows={2}
                      placeholder="Tulis catatan privat Anda untuk materi ini..."
                      value={newNoteText}
                      onChange={(e) => {
                        if (!newNoteText && noteTime === undefined) setNoteTime(noteTimeValue);
                        setNewNoteText(e.target.value);
                      }}
                      className="w-full rounded-xl border border-stone-300 p-3 text-sm text-slate-900 focus:border-emerald-800 focus:outline-none"
                    />
                    {youtubeVideo && <div className="space-y-1">
                      <label htmlFor="note-timestamp" className="block text-sm font-semibold">Waktu video utama (opsional)</label>
                      <input id="note-timestamp" className="min-h-11 w-full rounded-lg border border-stone-300 px-3 text-sm sm:max-w-48"
                        value={noteTimeValue} placeholder="07:33 atau 1:02:03" aria-invalid={invalidNoteTime}
                        aria-describedby="note-time-help" disabled={collection.saving} onChange={event => setNoteTime(event.target.value)} />
                      <p id="note-time-help" className={invalidNoteTime ? 'text-xs text-rose-800' : 'text-xs text-slate-600'}>
                        {invalidNoteTime ? 'Masukkan waktu yang valid, misalnya 07:33 atau 1:02:03.' : 'Isi menit dan detik, misalnya 07:33. Kosongkan untuk catatan tanpa waktu.'}
                      </p>
                    </div>}
                    <div className="flex flex-wrap gap-2 justify-between items-center">
                      <span className="text-xs text-stone-600">
                        {collection.sync ? 'Catatan privat tersimpan di akun Anda.' : 'Catatan demo tersimpan di browser ini.'}
                      </span>
                      <button
                        type="submit"
                        disabled={!newNoteText.trim() || invalidNoteTime || collection.blocked}
                        className="flex min-h-11 items-center gap-1 bg-emerald-900 text-white text-xs font-bold px-3 py-1.5 rounded-lg hover:bg-emerald-950 disabled:bg-stone-200 disabled:text-stone-600"
                      >
                        <Plus size={14} />
                        Simpan Catatan
                      </button>
                    </div>
                  </form>

                  <div className="space-y-2 pt-2">
                    {collection.loading ? <p role="status">Memuat catatan…</p> : collection.error ? <p role="alert" className="text-sm text-rose-800">{collection.error} <button className="min-h-11 underline" onClick={() => void collection.refresh()}>Muat ulang</button></p> : notes.length === 0 ? (
                      <div className="text-xs text-stone-600 italic text-center py-4">
                        Belum ada catatan. Tuliskan faedah atau poin penting di atas.
                      </div>
                    ) : (
                      notes.map((note) => (
                        <div key={note.id} className="p-3 bg-stone-50 rounded-xl border border-stone-200 flex justify-between gap-3 text-xs">
                          <div className="min-w-0 flex-1">
                            {note.timestampSeconds != null && youtubeVideo && <button type="button" className="min-h-11 font-bold text-emerald-800 underline"
                              onClick={() => seekTo(note.timestampSeconds!, '')}>
                              Putar dari {formatTimestamp(note.timestampSeconds)}
                            </button>}
                            <NoteEditor note={note} onSave={collection.editNote} busy={collection.saving} />
                            <p className="text-xs text-stone-600">{new Date(note.createdAt).toLocaleString('id-ID')}{collection.isLocal(note.id) && ' · Di perangkat ini'}</p>
                          </div>
                          <button
                            type="button"
                            disabled={collection.saving} onClick={() => { if (window.confirm('Hapus catatan ini?')) void collection.removeNote(note); }}
                            aria-label="Hapus catatan"
                            className="h-11 w-11 shrink-0 text-stone-600 hover:text-red-700"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* Tab 2: Daftar Isi Video */}
              {isTabActive === 2 && (
                <div>
                  {markers.length > 0 ? (
                    <TimestampList markers={markers} activeMarker={activeMarker} onSeek={seekTo} />
                  ) : (
                    <div className="text-xs text-stone-500 py-4">Video ini belum memiliki penanda waktu.</div>
                  )}
                </div>
              )}

              {/* Tab 3: Semua materi */}
              {isTabActive === 3 && (
                <div className="space-y-3">
                  {materials.length > 0 ? (
                    materials.map(mat => {
                      const MaterialIcon = mat.type === 'youtube' ? Video : mat.type === 'audio' ? FileAudio
                        : mat.type === 'link' || mat.type === 'drive' ? Link2 : FileText;
                      const isActive = (mat.id || mat.url) === (activeMaterial?.id || activeMaterial?.url);
                      return <div
                        key={mat.id || mat.url}
                        className={`flex flex-col gap-3 rounded-xl border p-3 sm:flex-row sm:items-center ${isActive ? 'border-emerald-700 bg-emerald-50' : 'border-stone-200 bg-stone-50'}`}
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-800">
                            <MaterialIcon size={20} aria-hidden="true" />
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-800 text-sm [overflow-wrap:anywhere]">{mat.filename || materialLabel(mat.type)}</p>
                            {mat.filename && <p className="text-xs text-slate-600">{materialLabel(mat.type)}</p>}
                          </div>
                        </div>
                        <div className="flex shrink-0 gap-2">
                          <button type="button" aria-pressed={isActive} onClick={() => handleSelectMaterial(mat)}
                            className="inline-flex min-h-11 flex-1 items-center justify-center rounded-lg bg-emerald-800 px-3 text-xs font-bold text-white hover:bg-emerald-900 focus-visible:ring-2 focus-visible:ring-emerald-700 sm:flex-none">
                            {isActive ? 'Lihat materi aktif' : mat.type === 'youtube' || mat.type === 'audio' ? 'Buka pemutar' : 'Baca di sini'}
                          </button>
                          {isWebLink(mat.url) && !mat.requiresAuth && <a href={mat.url} target="_blank" rel="noreferrer"
                            aria-label={'Buka ' + (mat.filename || materialLabel(mat.type)) + ' di tab baru'}
                            className="flex h-11 w-11 items-center justify-center rounded-lg border border-stone-300 text-slate-600 hover:bg-stone-100 focus-visible:ring-2 focus-visible:ring-emerald-700">
                            <ExternalLink className="h-4 w-4" />
                          </a>}
                        </div>
                      </div>;
                    })
                  ) : (
                    <div className="text-xs text-stone-600 italic py-4">Tidak ada materi pendukung tambahan.</div>
                  )}
                </div>
              )}

              {/* Tab 4: Kuis Evaluasi */}
              {isTabActive === 4 && lesson.quiz && (
                <div className="pt-2">
                  {userId.startsWith('demo-') ? <p className="text-sm text-slate-700">Masuk dengan akun peserta untuk mengerjakan kuis dan menyimpan nilai. Kuis tidak tersedia pada akun demo.</p> : userId ? <QuizComponent quizId={lesson.quiz.id} /> : <Link className="portal-button portal-button--primary" to={loginPath}>Masuk untuk mengerjakan kuis</Link>}
                </div>
              )}
            </div>
          </div>

          {/* Desktop Sidebar: Markers + Sibling Nav */}
          <div className="hidden lg:flex flex-col gap-4">
            {markers.length > 0 && (
              <div className="bg-white rounded-2xl border border-stone-200 p-4 space-y-3">
                <h2 className="font-bold text-slate-900 flex items-center gap-2 text-sm">
                  <List size={16} />
                  Daftar Isi Video
                </h2>
                <TimestampList markers={markers} activeMarker={activeMarker} onSeek={seekTo} />
              </div>
            )}

            {siblings.length > 1 && (
              <div className="bg-white rounded-2xl border border-stone-200 p-4 space-y-2">
                <h2 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                  <Video size={16} />
                  Pertemuan Lainnya
                </h2>
                <div className="space-y-1 max-h-64 overflow-y-auto">
                  {siblings.map((s: LessonItem) => (
                    <Link
                      key={s.id}
                      to={location.pathname.startsWith('/belajar') ? `/belajar/lesson/${s.id}` : `/lesson/${s.id}`}
                      className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                        s.id === lesson.id
                          ? 'bg-emerald-50 text-emerald-900 font-bold'
                          : 'text-slate-600 hover:bg-stone-50'
                      }`}
                    >
                      <span className="w-6 h-6 rounded-full bg-stone-100 flex items-center justify-center text-[10px] font-bold shrink-0">
                        {s.sequence}
                      </span>
                      <span className="line-clamp-2">{s.title}</span>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Prev / Next Navigation */}
        <nav className="flex items-center justify-between gap-4 pt-4 border-t border-stone-200">
          {prevLesson ? (
            <Link
              to={location.pathname.startsWith('/belajar') ? `/belajar/lesson/${prevLesson.id}` : `/lesson/${prevLesson.id}`}
              className="flex max-w-[48%] items-center gap-2 rounded-xl border border-stone-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition-colors hover:border-emerald-900/30 hover:bg-stone-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
            >
              <ChevronLeft size={18} className="shrink-0 text-emerald-900" />
              <div className="min-w-0">
                <div className="text-[10px] text-stone-500 font-normal">Sebelumnya</div>
                <div className="break-words">{prevLesson.title}</div>
              </div>
            </Link>
          ) : <div />}

          {nextLesson ? (
            <Link
              to={location.pathname.startsWith('/belajar') ? `/belajar/lesson/${nextLesson.id}` : `/lesson/${nextLesson.id}`}
              className="ml-auto flex max-w-[48%] items-center gap-2 rounded-xl border border-stone-200 bg-white px-4 py-3 text-right text-sm font-semibold text-slate-700 transition-colors hover:border-emerald-900/30 hover:bg-stone-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
            >
              <div className="min-w-0">
                <div className="text-[10px] text-stone-500 font-normal">Berikutnya</div>
                <div className="break-words">{nextLesson.title}</div>
              </div>
              <ChevronRight size={18} className="shrink-0 text-emerald-900" />
            </Link>
          ) : <div />}
        </nav>

      </div>
    </div>
  );
}

function TimestampList({
  markers,
  activeMarker,
  onSeek,
}: {
  markers: LessonMarker[];
  activeMarker: string | null;
  onSeek: (seconds: number, id: string) => void;
}) {
  return (
    <div className="space-y-1">
      {markers.map((marker) => (
        <button
          key={marker.id}
          aria-current={activeMarker === marker.id ? 'true' : undefined}
          onClick={() => onSeek(marker.timestamp, marker.id)}
          className={`w-full min-h-11 flex items-start gap-3 px-3 py-2 rounded-lg text-left text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 ${
            activeMarker === marker.id
              ? 'bg-emerald-50 text-emerald-900 font-bold'
              : 'hover:bg-stone-50 text-slate-600'
          }`}
        >
          <span
            className={`shrink-0 mt-0.5 rounded-md px-1.5 py-0.5 text-[10px] font-mono font-bold ${
              activeMarker === marker.id
                ? 'bg-emerald-900 text-white'
                : 'bg-stone-200 text-stone-700'
            }`}
          >
            {formatTimestamp(marker.timestamp)}
          </span>
          <div className="min-w-0">
            <div className="font-semibold leading-snug">{marker.title}</div>
            {marker.description && (
              <div className="text-xs text-stone-600 mt-0.5 break-words">{marker.description}</div>
            )}
          </div>
        </button>
      ))}
    </div>
  );
}
