import { useAdminAccess } from './components/admin-access';
/* Hallmark · pre-emit critique: P5 H5 E5 S5 R5 V5
 * Hallmark · genre: modern-minimal · macrostructure: expandable curriculum workbench · design-system: design.md · designed-as-app
 */
import { useEffect, useMemo, useState } from "react";
import {
  useCreate,
  useDelete,
  useList,
  useOne,
  useUpdate,
} from "@refinedev/core";
import {
  ArrowDown,
  ArrowUp,
  BookOpenCheck,
  ChevronDown,
  Edit3,
  FileAudio,
  FileQuestion,
  Files,
  FileText,
  Link2,
  LoaderCircle,
  Plus,
  Trash2,
  Video,
  X,
} from "lucide-react";
import { useOutletContext, useParams, useSearchParams } from "react-router-dom";
import { ErrorAlert } from "../../components/public/UIStates";
import { DataLoading } from '../../components/ui/DataLoading';
import { useDialog } from "../../components/ui/useDialog";
import { MaterialViewer } from "../../components/material/MaterialViewer";
import { AdminLessonForm } from "./AdminLessonForm";
import {
  AdminMaterialDialog,
  type LessonMaterial,
} from "./AdminMaterialDialog";
import { AdminQuizDialog, type LessonQuiz } from "./AdminQuizDialog";
import { AdminTranscriptDialog } from './AdminTranscriptDialog';
import { ProgramRevisionNotice } from '../../components/ui/ProgramRevisionNotice';

interface ChapterItem {
  id: string;
  title: string;
  sequence: number;
}
interface CurriculumLessonItem {
  id: string;
  chapterId?: string;
  title: string;
  sequence: number;
  status: "draft" | "published";
  materialCount?: number;
  hasQuiz?: boolean;
}
interface LessonDetail extends CurriculumLessonItem {
  description?: string;
  materials?: LessonMaterial[];
  quiz?: LessonQuiz | null;
  transcripts?: LessonMaterial[];
}
type ModuleForm = { id?: string; title: string } | null;
type ContentDialog = { type: "material" | "quiz"; lessonId: string } | null;

const getErrorMessage = (error: unknown, fallback: string) =>
  error && typeof error === "object" && "message" in error
    ? String(error.message)
    : fallback;
const materialLabel: Record<LessonMaterial["type"], string> = {
  youtube: "YouTube",
  PDF: "PDF",
  audio: "Audio",
  drive: "Google Drive",
  DOCX: "DOCX",
  link: "Tautan",
};

function MeetingCard({
  lesson,
  highlighted,
  onEdit,
  onMaterial,
  onQuiz,
  onDelete,
  onMove,
  moving,
  first,
  last,
  privatePdf,
  onChanged,
}: {
  lesson: CurriculumLessonItem;
  highlighted: boolean;
  onEdit: () => void;
  onMaterial: () => void;
  onQuiz: () => void;
  onDelete: () => void;
  onMove: (direction: number) => void;
  moving: boolean;
  first: boolean;
  last: boolean;
  privatePdf: boolean;
  onChanged: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [previewIndex, setPreviewIndex] = useState(0);
  const [pdfOpen, setPdfOpen] = useState(false);
  const detailQuery = useOne<LessonDetail>({
    resource: "lessons",
    id: lesson.id,
    queryOptions: { enabled: expanded },
  });
  const { canWriteContent, canPublishContent } = useAdminAccess();
  const readOnly = canWriteContent === false || (canPublishContent === false && lesson.status !== 'draft');
  const detail = detailQuery.result;
  const materials = [...(detail?.materials || []), ...(detail?.transcripts || [])];
  const activeMaterial = materials[previewIndex] || materials[0];
  const iconFor = (type: LessonMaterial["type"]) =>
    type === "youtube"
      ? Video
      : type === "audio"
        ? FileAudio
        : type === "link" || type === "drive"
          ? Link2
          : FileText;

  return (
    <article id={'meeting-' + lesson.id} tabIndex={highlighted ? -1 : undefined} aria-label={highlighted ? 'Pertemuan dipilih: ' + lesson.title : undefined} className={`scroll-mt-24 overflow-hidden rounded-xl border bg-slate-50 ${highlighted ? 'border-emerald-700 focus:outline-2 focus:outline-emerald-700' : 'border-slate-200'}`}>
      {pdfOpen && <AdminTranscriptDialog lessonId={lesson.id} onClose={() => setPdfOpen(false)} onChanged={() => { void detailQuery.query.refetch(); onChanged(); }} />}
      <div className="flex min-w-0 flex-col gap-3 p-4 sm:flex-row sm:items-center">
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          aria-expanded={expanded}
          className="flex min-w-0 flex-1 items-start gap-3 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-200 text-xs font-bold text-slate-700">
            {lesson.sequence}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block break-words text-sm font-bold text-slate-900">
              {lesson.title}
            </span>
            <span className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1">
                <Files className="h-3.5 w-3.5" /> {lesson.materialCount || 0}{" "}
                materi
              </span>
              <span className="inline-flex items-center gap-1">
                <FileQuestion className="h-3.5 w-3.5" />{" "}
                {lesson.hasQuiz ? "Ada kuis" : "Tanpa kuis"}
              </span>
              <span
                className={
                  lesson.status === "published"
                    ? "text-emerald-600"
                    : "text-amber-600"
                }
              >
                {lesson.status === "published" ? "Terbit" : "Draf"}
              </span>
            </span>
          </span>
          <ChevronDown
            className={`mt-2 h-4 w-4 shrink-0 text-slate-500 transition-transform motion-reduce:transition-none ${expanded ? "rotate-180" : ""}`}
          />
        </button>
        <div className="flex shrink-0 items-center gap-1 border-t border-slate-200 pt-3 sm:border-0 sm:pt-0">
          <button
            type="button"
            disabled={readOnly} onClick={onEdit}
            aria-label={"Edit " + lesson.title}
            className="inline-flex min-h-10 items-center gap-2 rounded-lg px-3 text-xs font-bold text-slate-700 hover:bg-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          >
            <Edit3 className="h-3.5 w-3.5" /> Edit
          </button>
          <button
            type="button"
            disabled={canPublishContent === false} onClick={onDelete}
            aria-label={`Hapus ${lesson.title}`}
            className="flex min-h-11 items-center justify-center gap-1 rounded-lg px-2 text-xs font-semibold text-rose-800 hover:bg-rose-50 focus-visible:ring-2 focus-visible:ring-rose-500"
          >
            <Trash2 className="h-4 w-4" /> Hapus
          </button>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-2 border-t border-slate-200 px-4 text-xs font-semibold text-slate-700">
        <span className="mr-auto">Urutan program</span>
        <button disabled={first || moving || readOnly} type="button" onClick={() => onMove(-1)} aria-label={'Naik satu urutan untuk ' + lesson.title}
          className="inline-flex items-center gap-1 rounded-lg px-2 hover:bg-slate-100 disabled:opacity-50"><ArrowUp size={15}/>Naik</button>
        <button disabled={last || moving || readOnly} type="button" onClick={() => onMove(1)} aria-label={'Turun satu urutan untuk ' + lesson.title}
          className="inline-flex items-center gap-1 rounded-lg px-2 hover:bg-slate-100 disabled:opacity-50"><ArrowDown size={15}/>Turun</button>
        {privatePdf && <button type="button" onClick={() => setPdfOpen(true)} className="inline-flex items-center gap-2 rounded-lg px-2 text-emerald-800 hover:bg-emerald-50">
          <FileText size={16}/>Kelola PDF privat & versi transkrip</button>}
      </div>
      {expanded && (
        <div className="border-t border-slate-200 bg-white/70 p-4 sm:p-5">
          {detailQuery.query.isError && (
            <ErrorAlert
              message={getErrorMessage(detailQuery.query.error, 'Materi gagal dimuat. Silakan coba lagi.')}
              onRetry={() => detailQuery.query.refetch()}
            />
          )}
          {detailQuery.query.isLoading ? (
            <DataLoading label="Memuat materi pertemuan…" />
          ) : !detailQuery.query.isError && (
            <div className="grid gap-4 lg:grid-cols-[15rem_minmax(0,1fr)]">
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-[0.12em] text-slate-500">
                    Daftar materi
                  </h4>
                  <span className="text-xs text-slate-600">
                    {materials.length} sumber
                  </span>
                </div>
                <div className="space-y-2">
                  {materials.map((material, index) => {
                    const Icon = iconFor(material.type);
                    return (
                      <button
                        type="button"
                        key={material.id || `${index}-${material.type}-${material.url}`}
                        aria-pressed={material === activeMaterial}
                        onClick={() => setPreviewIndex(index)}
                        className={`flex min-h-11 w-full items-center gap-3 rounded-lg border px-3 text-left text-xs transition-colors ${material === activeMaterial ? "border-emerald-700 bg-emerald-50/40 text-emerald-200" : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-200"}`}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="min-w-0 flex-1 truncate">
                          {material.filename || materialLabel[material.type]}
                        </span>
                      </button>
                    );
                  })}
                  {materials.length === 0 && (
                    <p className="rounded-lg border border-dashed border-slate-200 px-4 py-6 text-center text-xs text-slate-500">
                      Belum ada materi.
                    </p>
                  )}
                </div>
              </div>
              <div>
                <h4 className="mb-3 text-xs font-bold uppercase tracking-[0.12em] text-slate-500">
                  Pratinjau
                </h4>
                {activeMaterial ? (
                  <MaterialViewer
                    material={activeMaterial}
                    tone="admin"
                    compact
                  />
                ) : (
                  <div className="flex min-h-36 items-center justify-center rounded-xl border border-dashed border-slate-200 text-center text-xs text-slate-500">
                    Tambahkan materi untuk melihat pratinjau di sini.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
      <div className="grid border-t border-slate-200 sm:grid-cols-2">
        <button
          type="button"
          disabled={readOnly} onClick={onMaterial}
          className="group flex min-h-16 items-center gap-3 px-4 text-left hover:bg-emerald-50/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-400"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
            <Plus className="h-4 w-4" />
          </span>
          <span>
            <span className="block text-sm font-bold text-emerald-200">
              {lesson.materialCount ? "Kelola materi" : "Tambah materi"}
            </span>
            <span className="mt-0.5 block text-xs text-slate-500">
              Video, PDF, audio, atau tautan
            </span>
          </span>
        </button>
        <button
          type="button"
          disabled={readOnly} onClick={onQuiz}
          className="group flex min-h-16 items-center gap-3 border-t border-slate-200 px-4 text-left hover:bg-amber-50/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-amber-400 sm:border-l sm:border-t-0"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-50/60 text-amber-700">
            <FileQuestion className="h-4 w-4" />
          </span>
          <span>
            <span className="block text-sm font-bold text-amber-200">
              {lesson.hasQuiz ? "Kelola kuis" : "Tambah kuis"}
            </span>
            <span className="mt-0.5 block text-xs text-slate-500">
              Nilai kelulusan dan soal
            </span>
          </span>
        </button>
      </div>
    </article>
  );
}

export function AdminCurriculumPage() {
  const { id: programId } = useParams<{ id: string }>();
  const [params, setParams] = useSearchParams();
  const selectedLessonId = params.get('lesson');
  const { canWriteContent, canPublishContent } = useAdminAccess();
  const { revisionMode, privatePdf, programStatus } = useOutletContext<{ revisionMode: boolean; privatePdf: boolean; programStatus?: string } | undefined>() || {};
  const moduleLocked = canWriteContent === false || (canPublishContent === false && programStatus !== 'draft');
  const [lessonEditor, setLessonEditor] = useState<{
    lessonId: string | null;
    chapterId?: string;
  } | null>(null);
  const [contentDialog, setContentDialog] = useState<ContentDialog>(null);
  const [moduleForm, setModuleForm] = useState<ModuleForm>(null);
  const [feedback, setFeedback] = useState<{
    type: "error" | "success";
    message: string;
  } | null>(null);
  const [search, setSearch] = useState("");
  const { mutate: saveOrder, mutation: orderMutation } = useCreate();
  const chaptersQuery = useList<ChapterItem>({
    resource: "chapters",
    filters: [{ field: "programId", operator: "eq", value: programId }],
    sorters: [{ field: "sequence", order: "asc" }],
    pagination: { mode: "off" },
    queryOptions: { enabled: !!programId && !revisionMode },
  });
  const lessonsQuery = useList<CurriculumLessonItem>({
    resource: "lessons",
    filters: [{ field: "programId", operator: "eq", value: programId }],
    sorters: [{ field: "sequence", order: "asc" }],
    pagination: { mode: "off" },
    queryOptions: { enabled: !!programId && !revisionMode },
  });
  const { mutate: createChapter, mutation: createChapterMutation } =
    useCreate();
  const { mutate: updateChapter, mutation: updateChapterMutation } =
    useUpdate();
  const { mutate: deleteChapter, mutation: deletingChapter } = useDelete();
  const { mutate: deleteLesson, mutation: deletingLesson } = useDelete();
  const chapters = chaptersQuery.result.data;
  const lessons = lessonsQuery.result.data;
  const needle = search.trim().toLocaleLowerCase('id-ID');
  const matches = (lesson: CurriculumLessonItem) => lesson.title.toLocaleLowerCase('id-ID').includes(needle);
  const matchCount = lessons.filter(matches).length;
  const ungroupedLessons = useMemo(
    () => lessons.filter((lesson) => !lesson.chapterId),
    [lessons],
  );
  const isLoading =
    chaptersQuery.query.isLoading || lessonsQuery.query.isLoading;
  const selectedLessonExists = lessons.some(lesson => lesson.id === selectedLessonId);
  useEffect(() => {
    if (!selectedLessonId || !selectedLessonExists || isLoading || revisionMode) return;
    const meeting = document.getElementById('meeting-' + selectedLessonId);
    meeting?.focus({ preventScroll: true });
    meeting?.scrollIntoView?.({ block: 'nearest' });
  }, [selectedLessonId, selectedLessonExists, isLoading, revisionMode]);
  const isSavingModule = Boolean(
    createChapterMutation.isPending || updateChapterMutation.isPending,
  );
  const { ref: moduleDialogRef, close: closeModuleDialog } = useDialog({
    open: !!moduleForm,
    onClose: () => setModuleForm(null),
    pending: isSavingModule,
    dirty: !!moduleForm && moduleForm.title !== (chapters.find(chapter => chapter.id === moduleForm.id)?.title || ''),
  });
  const refresh = () =>
    void Promise.all([
      chaptersQuery.query.refetch(),
      lessonsQuery.query.refetch(),
    ]);
  const savedContent = () => {
    void lessonsQuery.query.refetch();
    setFeedback({
      type: "success",
      message: "Konten pertemuan berhasil diperbarui.",
    });
  };
  const moveLesson = (lesson: CurriculumLessonItem, direction: number) => {
    if (orderMutation.isPending || lessonsQuery.query.isFetching || needle) return;
    const ids = lessons.map(item => item.id);
    const index = ids.indexOf(lesson.id);
    const target = index + direction;
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target]!, ids[index]!];
    saveOrder({ resource: 'lesson-order', values: { programId, ids } }, { onSuccess: () => {
      refresh();
      setFeedback({ type: 'success', message: 'Urutan pertemuan diperbarui.' });
    }, onError: error => setFeedback({ type: 'error', message: getErrorMessage(error, 'Urutan gagal disimpan.') }) });
  };
  const saveModule = () => {
    if (!moduleForm?.title.trim() || isSavingModule) return;
    setFeedback(null);
    const options = {
      onSuccess: () => {
        setModuleForm(null);
        setFeedback({
          type: "success" as const,
          message: "Modul berhasil disimpan.",
        });
      },
      onError: (error: unknown) =>
        setFeedback({
          type: "error" as const,
          message: getErrorMessage(error, "Modul belum dapat disimpan."),
        }),
    };
    if (moduleForm.id)
      updateChapter(
        {
          resource: "chapters",
          id: moduleForm.id,
          values: { title: moduleForm.title.trim() },
        },
        options,
      );
    else
      createChapter(
        {
          resource: "chapters",
          values: {
            programId,
            title: moduleForm.title.trim(),
            sequence:
              Math.max(0, ...chapters.map((chapter) => chapter.sequence)) + 1,
          },
        },
        options,
      );
  };
  const removeModule = (chapter: ChapterItem) => {
    if (deletingChapter.isPending) return;
    const count = lessons.filter(
      (lesson) => lesson.chapterId === chapter.id,
    ).length;
    if (count)
      return setFeedback({
        type: "error",
        message: `Modul “${chapter.title}” masih memiliki ${count} pertemuan.`,
      });
    if (!window.confirm(`Hapus modul “${chapter.title}”?`)) return;
    deleteChapter(
      { resource: "chapters", id: chapter.id },
      {
        onSuccess: () => setFeedback({ type: 'success', message: 'Modul berhasil dihapus.' }),
        onError: (error) =>
          setFeedback({
            type: "error",
            message: getErrorMessage(error, "Modul belum dapat dihapus."),
          }),
      },
    );
  };
  const removeLesson = (lesson: CurriculumLessonItem) => {
    if (deletingLesson.isPending) return;
    if (
      !window.confirm(
        `Hapus pertemuan “${lesson.title}” beserta materi dan kuisnya?`,
      )
    )
      return;
    deleteLesson(
      { resource: "lessons", id: lesson.id },
      {
        onSuccess: () => {
          setFeedback({
            type: "success",
            message: "Pertemuan berhasil dihapus.",
          });
        },
        onError: (error) =>
          setFeedback({
            type: "error",
            message: getErrorMessage(error, "Pertemuan belum dapat dihapus."),
          }),
      },
    );
  };
  const lessonList = (items: CurriculumLessonItem[], chapterId?: string) => (
    <div className="space-y-3">
      {items.filter(matches).map((lesson) => (
        <MeetingCard
          key={lesson.id}
          lesson={lesson}
          highlighted={selectedLessonId === lesson.id}
          onEdit={() => setLessonEditor({ lessonId: lesson.id, chapterId })}
          onMaterial={() =>
            setContentDialog({ type: "material", lessonId: lesson.id })
          }
          onQuiz={() => setContentDialog({ type: "quiz", lessonId: lesson.id })}
          onDelete={() => removeLesson(lesson)}
          onMove={direction => moveLesson(lesson, direction)}
          first={lesson === lessons[0]}
          last={lesson === lessons.at(-1)}
          privatePdf={privatePdf === true}
          moving={orderMutation.isPending || lessonsQuery.query.isFetching || !!needle}
          onChanged={savedContent}
        />
      ))}
      {items.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-200 px-5 py-8 text-center">
          <p className="text-sm font-semibold text-slate-700">
            Belum ada pertemuan
          </p>
          <button
            type="button"
            disabled={canWriteContent === false} onClick={() => setLessonEditor({ lessonId: null, chapterId })}
            className="mt-3 inline-flex min-h-10 items-center gap-2 rounded-lg px-3 text-xs font-bold text-emerald-700 hover:bg-emerald-50/50"
          >
            <Plus className="h-3.5 w-3.5" /> Tambah pertemuan
          </button>
        </div>
      )}
    </div>
  );
  if (revisionMode) return <ProgramRevisionNotice programId={programId || ''} />;
  if (isLoading)
    return <DataLoading label="Memuat modul dan pertemuan…" />;
  if (chaptersQuery.query.isError || lessonsQuery.query.isError)
    return (
      <ErrorAlert
        message={getErrorMessage(chaptersQuery.query.error || lessonsQuery.query.error, 'Kurikulum gagal dimuat lengkap. Penyuntingan dinonaktifkan agar data tetap aman.')}
        onRetry={refresh}
      />
    );

  return (
    <div className="space-y-5">
      {(chaptersQuery.query.isFetching || lessonsQuery.query.isFetching) && <DataLoading compact label="Memperbarui kurikulum…" />}
      {selectedLessonId && <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-900">
        <p>{selectedLessonExists ? 'Pertemuan yang dipilih sudah ditandai.' : 'Pertemuan yang dipilih tidak ditemukan di kurikulum ini.'}</p>
        <button type="button" className="min-h-11 font-semibold underline" onClick={() => {
          const next = new URLSearchParams(params);
          next.delete('lesson');
          setParams(next, { replace: true, preventScrollReset: true });
        }}>Hapus penanda</button>
      </div>}
      <label className="block text-sm font-semibold text-slate-700">
        Cari pertemuan
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="mt-2 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3"
          placeholder="Judul pertemuan…"
        />
      </label>
      {needle && <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <p role="status">{matchCount ? matchCount + ' pertemuan cocok.' : 'Tidak ada pertemuan yang cocok.'} Hapus pencarian untuk mengatur urutan.</p>
        <button className="portal-button" onClick={() => setSearch('')}>Hapus pencarian</button>
      </div>}
      <section className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 xl:flex-row xl:items-center xl:justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-bold text-slate-900">
            <BookOpenCheck className="h-5 w-5 text-emerald-600" /> Pertemuan,
            materi, dan kuis
          </h2>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-500">
            Pilih judul untuk melihat materi. Urutan berlaku untuk seluruh program, termasuk pertemuan di dalam modul.
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            disabled={moduleLocked} onClick={() => setModuleForm({ title: "" })}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-slate-200 px-4 text-sm font-bold text-slate-800 hover:bg-slate-200"
          >
            <Plus className="h-4 w-4" /> Tambah modul
          </button>
          <button
            type="button"
            disabled={canWriteContent === false} onClick={() => setLessonEditor({ lessonId: null })}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-emerald-800 px-4 text-sm font-bold text-white hover:bg-emerald-900"
          >
            <Plus className="h-4 w-4" /> Tambah pertemuan
          </button>
        </div>
      </section>
      {feedback && (
        <div
          role={feedback.type === "error" ? "alert" : "status"}
          className={`flex items-start justify-between gap-3 rounded-lg border px-4 py-3 text-sm ${feedback.type === "error" ? "border-rose-800 bg-rose-50/40 text-rose-200" : "border-emerald-800 bg-emerald-50/40 text-emerald-200"}`}
        >
          <span>{feedback.message}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Tutup notifikasi"
            className="flex h-8 w-8 items-center justify-center rounded-md hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
      {ungroupedLessons.some(matches) && (
        <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
          <div className="mb-4">
            <h3 className="text-base font-bold text-slate-900">
              Pertemuan langsung
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Pertemuan yang tidak dikelompokkan dalam modul.
            </p>
          </div>
          {lessonList(ungroupedLessons)}
        </section>
      )}
      <div className="space-y-4">
        {chapters.map((chapter, index) => {
          const chapterLessons = lessons.filter(
            (lesson) => lesson.chapterId === chapter.id,
          );
          if (needle && !chapterLessons.some(matches)) return null;
          return (
            <section
              key={chapter.id}
              className="overflow-hidden rounded-xl border border-slate-200 bg-white"
            >
              <header className="flex flex-col gap-3 border-b border-slate-200 bg-slate-50/60 p-4 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                    Modul {index + 1}
                  </p>
                  <h3 className="mt-1 break-words text-base font-bold text-slate-900">
                    {chapter.title}
                  </h3>
                  <p className="mt-1 text-xs text-slate-500">
                    {chapterLessons.length} pertemuan ·{" "}
                    {chapterLessons.reduce(
                      (sum, lesson) => sum + (lesson.materialCount || 0),
                      0,
                    )}{" "}
                    materi
                  </p>
                </div>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      setModuleForm({ id: chapter.id, title: chapter.title })
                    }
                    disabled={moduleLocked} aria-label={`Edit modul ${chapter.title}`}
                    className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-200 hover:text-slate-900"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeModule(chapter)}
                    disabled={canPublishContent === false} aria-label={`Hapus modul ${chapter.title}`}
                    className="flex min-h-11 items-center justify-center gap-1 rounded-lg px-2 text-xs font-semibold text-rose-800 hover:bg-rose-50"
                  >
                    <Trash2 className="h-4 w-4" /> Hapus
                  </button>
                </div>
              </header>
              <div className="p-4">
                {lessonList(chapterLessons, chapter.id)}
                <button
                  type="button"
                  disabled={canWriteContent === false} onClick={() =>
                    setLessonEditor({ lessonId: null, chapterId: chapter.id })
                  }
                  className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-dashed border-slate-200 text-sm font-bold text-emerald-700 hover:border-emerald-700 hover:bg-emerald-50/30"
                >
                  <Plus className="h-4 w-4" /> Tambah pertemuan ke modul
                </button>
              </div>
            </section>
          );
        })}
      </div>
      {!needle && chapters.length === 0 && ungroupedLessons.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-200 bg-white px-5 py-12 text-center">
          <h3 className="text-base font-bold text-slate-900">
            Program belum memiliki pertemuan
          </h3>
          <p className="mx-auto mt-2 max-w-lg text-sm text-slate-500">
            Buat pertemuan terlebih dahulu, lalu tambahkan materi dan kuis dari
            kartunya.
          </p>
          <button
            type="button"
            disabled={canWriteContent === false} onClick={() => setLessonEditor({ lessonId: null })}
            className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-lg bg-emerald-800 px-4 text-sm font-bold text-white hover:bg-emerald-900"
          >
            <Plus className="h-4 w-4" /> Buat pertemuan pertama
          </button>
        </div>
      )}
      {moduleForm && (
        <div className="fixed inset-0 z-[110] flex items-end justify-center bg-white/85 sm:items-center sm:p-4">
          <div
            ref={moduleDialogRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="module-form-title"
            className="max-h-[94dvh] w-full overflow-y-auto rounded-t-2xl border border-slate-200 bg-white p-5 sm:max-w-md sm:rounded-2xl sm:p-6"
          >
            <h2 id="module-form-title" className="text-lg font-bold">
              {moduleForm.id ? "Edit modul" : "Tambah modul"}
            </h2>
            {feedback?.type === "error" && (
              <p role="alert" className="mt-3 text-sm text-rose-800">
                {feedback.message}
              </p>
            )}
            <label className="mt-4 block text-sm font-semibold">
              Nama modul *
              <input
                disabled={isSavingModule}
                maxLength={180}
                required
                value={moduleForm.title}
                onChange={(event) =>
                  setModuleForm({ ...moduleForm, title: event.target.value })
                }
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    saveModule();
                  }
                }}
                className="mt-2 min-h-11 w-full rounded-lg border border-slate-300 px-3"
              />
            </label>
            <div className="mt-5 flex gap-2">
              <button
                type="button"
                disabled={isSavingModule}
                onClick={closeModuleDialog}
                className="min-h-11 rounded-lg border px-4"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={saveModule}
                disabled={isSavingModule || !moduleForm.title.trim()}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-emerald-100 px-4 font-semibold text-emerald-900 disabled:opacity-50"
              >
                {isSavingModule && (
                  <LoaderCircle className="h-4 w-4 animate-spin" />
                )}
                Simpan modul
              </button>
            </div>
          </div>
        </div>
      )}
      {lessonEditor && (
        <AdminLessonForm
          lessonId={lessonEditor.lessonId}
          programId={programId}
          chapterId={lessonEditor.chapterId}
          nextSequence={
            Math.max(0, ...lessons.map((lesson) => lesson.sequence)) + 1
          }
          onClose={() => {
            setLessonEditor(null);
          }}
          onSuccess={savedContent}
        />
      )}
      {contentDialog?.type === "material" && (
        <AdminMaterialDialog
          lessonId={contentDialog.lessonId}
          onClose={() => setContentDialog(null)}
          onSuccess={savedContent}
        />
      )}
      {contentDialog?.type === "quiz" && (
        <AdminQuizDialog
          lessonId={contentDialog.lessonId}
          onClose={() => setContentDialog(null)}
          onSuccess={savedContent}
        />
      )}
    </div>
  );
}
