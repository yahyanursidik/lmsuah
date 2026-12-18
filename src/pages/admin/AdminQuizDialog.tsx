import { useAdminAccess } from './components/admin-access';
import { useEffect, useRef, useState } from "react";
import { useOne, useUpdate } from "@refinedev/core";
import {
  AlertCircle,
  FileQuestion,
  LoaderCircle,
  Plus,
  Save,
  Trash2,
  X,
} from "lucide-react";
import {
  useFieldArray,
  useForm,
  useWatch,
  type Control,
  type SubmitHandler,
  type UseFormRegister,
  type UseFormSetValue,
} from "react-hook-form";
import { useDialog } from "../../components/ui/useDialog";
import { ErrorAlert } from "../../components/public/UIStates";

interface QuizQuestion {
  id?: string;
  type: "single_choice" | "true_false";
  text: string;
  explanation: string;
  points: number;
  options: Array<{ id?: string; text: string; isCorrect: boolean }>;
}
export interface LessonQuiz {
  id?: string;
  hasAttempts?: boolean;
  title: string;
  description: string;
  passingScore: number;
  maxAttempts: number;
  isPublished: boolean;
  questions: QuizQuestion[];
}
interface QuizFormData extends LessonQuiz {
  enabled: boolean;
}
interface LessonRecord {
  id: string;
  updatedAt?: string;
  title: string;
  quiz?: LessonQuiz | null;
}

const defaults = (): QuizFormData => ({
  enabled: true,
  title: "Kuis Evaluasi",
  description: "",
  passingScore: 70,
  maxAttempts: 3,
  isPublished: false,
  questions: [],
});
const newQuestion = (): QuizQuestion => ({
  type: "single_choice",
  text: "",
  explanation: "",
  points: 1,
  options: [
    { text: "", isCorrect: true },
    { text: "", isCorrect: false },
  ],
});
const getError = (error: unknown) =>
  error && typeof error === "object" && "message" in error
    ? String(error.message)
    : "Kuis belum dapat disimpan.";

function QuestionCard({
  index,
  control,
  register,
  setValue,
  onRemove,
}: {
  index: number;
  control: Control<QuizFormData>;
  register: UseFormRegister<QuizFormData>;
  setValue: UseFormSetValue<QuizFormData>;
  onRemove: () => void;
}) {
  const { fields, append, remove, replace } = useFieldArray({
    control,
    name: `questions.${index}.options`,
  });
  const type = useWatch({ control, name: `questions.${index}.type` });
  const options =
    useWatch({ control, name: `questions.${index}.options` }) || [];
  const markCorrect = (selected: number) =>
    options.forEach((_, optionIndex) =>
      setValue(
        `questions.${index}.options.${optionIndex}.isCorrect`,
        optionIndex === selected,
        { shouldDirty: true },
      ),
    );
  return (
    <article className="rounded-xl border border-slate-700 bg-slate-50 p-4 sm:p-5">
      <label className="mb-4 block text-sm font-semibold text-slate-700">
        Jenis soal
        <select
          {...register(`questions.${index}.type`, {
            onChange: (event) => {
              if (event.target.value === "true_false")
                replace([
                  { text: "Benar", isCorrect: true },
                  { text: "Salah", isCorrect: false },
                ]);
            },
          })}
          className="mt-2 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3"
        >
          <option value="single_choice">Pilihan tunggal</option>
          <option value="true_false">Benar / Salah</option>
        </select>
      </label>
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-bold text-slate-900">Soal {index + 1}</h3>
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Hapus soal ${index + 1}`}
          className="flex h-10 w-10 items-center justify-center rounded-lg text-rose-400 hover:bg-rose-950/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-[minmax(0,1fr)_9rem]">
        <label className="space-y-2">
          <span className="text-xs font-semibold text-slate-500">
            Pertanyaan *
          </span>
          <textarea
            rows={2}
            required
            {...register(`questions.${index}.text`)}
            className="w-full rounded-lg border border-slate-700 bg-white px-3.5 py-3 text-sm text-slate-900 outline-none focus:border-emerald-400"
          />
        </label>
        <label className="space-y-2">
          <span className="text-xs font-semibold text-slate-500">Poin</span>
          <input
            type="number"
            min="1"
            max="100"
            {...register(`questions.${index}.points`, { valueAsNumber: true })}
            className="min-h-11 w-full rounded-lg border border-slate-700 bg-white px-3.5 text-sm text-slate-900 outline-none focus:border-emerald-400"
          />
        </label>
      </div>
      <div className="mt-4 space-y-2">
        <span className="text-xs font-semibold text-slate-500">
          Pilihan jawaban · tandai satu jawaban benar
        </span>
        {fields.map((field, optionIndex) => (
          <div key={field.id} className="flex items-center gap-2">
            <input
              type="radio"
              name={`correct-${index}`}
              checked={Boolean(options[optionIndex]?.isCorrect)}
              onChange={() => markCorrect(optionIndex)}
              aria-label={`Jawaban benar opsi ${optionIndex + 1} untuk soal ${index + 1}`}
              className="size-6 shrink-0 accent-emerald-700"
            />
            <input
              required
              {...register(`questions.${index}.options.${optionIndex}.text`)}
              aria-label={`Opsi ${optionIndex + 1} untuk soal ${index + 1}`}
              placeholder={`Opsi ${optionIndex + 1}`}
              className="min-h-10 min-w-0 flex-1 rounded-lg border border-slate-700 bg-white px-3 text-sm text-slate-900 outline-none placeholder:text-slate-600 focus:border-emerald-400"
            />
            <button
              type="button"
              onClick={() => remove(optionIndex)}
              disabled={fields.length <= 2}
              aria-label={`Hapus opsi ${optionIndex + 1}`}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-200 hover:text-rose-400 disabled:opacity-30"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
      {type !== "true_false" && (
        <button
          type="button"
          onClick={() => append({ text: "", isCorrect: false })}
          className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-xs font-bold text-emerald-800 hover:bg-emerald-50"
        >
          <Plus className="h-3.5 w-3.5" /> Tambah opsi
        </button>
      )}
      <label className="mt-4 block space-y-2">
        <span className="text-xs font-semibold text-slate-500">
          Penjelasan jawaban
        </span>
        <textarea
          rows={2}
          {...register(`questions.${index}.explanation`)}
          className="w-full rounded-lg border border-slate-700 bg-white px-3.5 py-3 text-sm text-slate-900 outline-none focus:border-emerald-400"
        />
      </label>
    </article>
  );
}

export function AdminQuizDialog({
  lessonId,
  onClose: closeParent,
  onSuccess,
}: {
  lessonId: string;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const { canPublishContent } = useAdminAccess();
  const [feedback, setFeedback] = useState<string | null>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (feedback) errorRef.current?.focus(); }, [feedback]);
  const lessonQuery = useOne<LessonRecord>({
    resource: "lessons",
    id: lessonId,
    queryOptions: { placeholderData: undefined },
  });
  const { mutate: updateLesson, mutation } = useUpdate();
  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    formState: { isDirty },
  } = useForm<QuizFormData>({ defaultValues: defaults() });
  const { ref: dialogRef, close: onClose } = useDialog({
    onClose: closeParent,
    pending: mutation.isPending,
    dirty: isDirty,
  });
  const { fields, append, remove } = useFieldArray({
    control,
    name: "questions",
  });
  const enabled = useWatch({ control, name: "enabled" });
  const baseRevision = useRef<string | undefined>(undefined);
  const storedQuiz = lessonQuery.result?.quiz;
  const canDelete = canPublishContent === true && storedQuiz?.id && !storedQuiz.hasAttempts;
  const deleteQuiz = () => {
    if (!canDelete || !storedQuiz?.id || !baseRevision.current || mutation.isPending) return;
    if (!window.confirm('Hapus kuis “' + storedQuiz.title + '” beserta soal dan pilihannya secara permanen? Materi pertemuan tetap tersimpan.')) return;
    setFeedback(null);
    updateLesson({
      resource: 'lessons', id: lessonId,
      values: { removeQuizId: storedQuiz.id, expectedUpdatedAt: baseRevision.current },
    }, {
      onSuccess: () => { onSuccess(); closeParent(); },
      onError: error => setFeedback(getError(error)),
    });
  };

  useEffect(() => {
    if (lessonQuery.result && !isDirty) {
      baseRevision.current = lessonQuery.result.updatedAt;
      reset(
        lessonQuery.result.quiz
          ? {
              ...lessonQuery.result.quiz,
              description: lessonQuery.result.quiz.description ?? '',
              questions: lessonQuery.result.quiz.questions.map(question => ({ ...question, explanation: question.explanation ?? '' })),
              enabled: true,
            }
          : defaults(),
      );
    }
  }, [lessonQuery.result, reset, isDirty]);

  const submit: SubmitHandler<QuizFormData> = ({
    enabled: isEnabled,
    ...quiz
  }) => {
    setFeedback(null);
    if (mutation.isPending || lessonQuery.query.isError || !lessonQuery.result) return;
    if (isEnabled && (!quiz.title.trim() || quiz.questions.some(item =>
      !item.text.trim() || item.options.some(option => !option.text.trim())))) {
      setFeedback('Isi judul kuis, pertanyaan, dan semua pilihan jawaban.');
      return;
    }
    if (isEnabled && quiz.questions.some(item =>
      new Set(item.options.map(option => option.text.trim().toLocaleLowerCase('id-ID'))).size !== item.options.length)) {
      setFeedback('Pilihan jawaban dalam satu soal harus berbeda.');
      return;
    }
    if (
      isEnabled &&
      quiz.questions.some(
        (question) =>
          question.options.filter((option) => option.isCorrect).length !== 1,
      )
    ) {
      setFeedback("Setiap soal harus memiliki tepat satu jawaban benar.");
      return;
    }
    updateLesson(
      {
        resource: "lessons",
        id: lessonId,
        values: { quiz: isEnabled ? quiz : null, expectedUpdatedAt: baseRevision.current },
      },
      {
        onSuccess: () => {
          onSuccess();
          closeParent();
        },
        onError: (error) => setFeedback(getError(error)),
      },
    );
  };

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      className="fixed inset-0 z-[130] flex items-end justify-center bg-slate-950/45 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quiz-dialog-title"
    >
      <div className="flex max-h-[94dvh] w-full flex-col rounded-t-2xl border border-slate-700 bg-white shadow-2xl sm:max-w-4xl sm:rounded-2xl">
        <header className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 sm:px-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-amber-600">
              Evaluasi
            </p>
            <h2
              id="quiz-dialog-title"
              className="mt-1 text-lg font-bold text-slate-900"
            >
              Tambah atau kelola kuis
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              {lessonQuery.result?.title || "Memuat pertemuan…"} · batas kelulusan, percobaan, dan bank soal.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={mutation.isPending}
            aria-label="Tutup"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </header>
        <form
          onSubmit={event => handleSubmit(submit)(event)}
          className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-6"
        >
          {lessonQuery.query.isError && (
            <ErrorAlert
              message="Kuis belum dapat dimuat. Coba lagi sebelum mengedit."
              onRetry={() => lessonQuery.query.refetch()}
            />
          )}
          <fieldset
            disabled={
              mutation.isPending ||
              lessonQuery.query.isLoading ||
              lessonQuery.query.isError ||
              !lessonQuery.result
            }
            className="contents"
          >
            {lessonQuery.result?.quiz?.hasAttempts && <p className="mb-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">Kuis sudah dikerjakan peserta. Soal dan aturan dikunci untuk menjaga riwayat; Anda masih dapat menyembunyikan atau menerbitkannya kembali.</p>}
            {feedback && (
              <div
                ref={errorRef} tabIndex={-1} role="alert"
                className="mb-4 flex items-start gap-2 rounded-lg border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-900"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                {feedback}
              </div>
            )}
            {lessonQuery.query.isLoading ? (
              <div className="h-64 animate-pulse rounded-xl bg-slate-50" />
            ) : (
              <div className="space-y-5">
                <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-slate-700 bg-slate-50 px-4 py-3">
                  <span>
                    <span className="block text-sm font-bold text-slate-900">
                      Aktifkan kuis
                    </span>
                    <span className="mt-1 block text-xs text-slate-500">
                      Nonaktifkan lalu simpan untuk menyembunyikan kuis. Soal dan riwayat tidak dihapus.
                    </span>
                  </span>
                  <input
                    type="checkbox"
                    {...register("enabled")}
                    className="h-5 w-5 accent-amber-500"
                  />
                </label>
                {enabled && (
                  <>
                    <fieldset disabled={lessonQuery.result?.quiz?.hasAttempts} className="contents">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <label className="space-y-2 sm:col-span-2">
                        <span className="text-sm font-semibold text-slate-700">
                          Judul kuis *
                        </span>
                        <input
                          required
                          {...register("title")}
                          className="min-h-11 w-full rounded-lg border border-slate-700 bg-slate-50 px-3.5 text-sm text-slate-900 outline-none focus:border-amber-500"
                        />
                      </label>
                      <label className="space-y-2">
                        <span className="text-sm font-semibold text-slate-700">
                          Nilai minimum lulus (%)
                        </span>
                        <input
                          type="number"
                          min="0"
                          max="100"
                          {...register("passingScore", { valueAsNumber: true })}
                          className="min-h-11 w-full rounded-lg border border-slate-700 bg-slate-50 px-3.5 text-sm text-slate-900 outline-none focus:border-amber-500"
                        />
                      </label>
                      <label className="space-y-2">
                        <span className="text-sm font-semibold text-slate-700">
                          Maksimal percobaan
                        </span>
                        <input
                          type="number"
                          min="1"
                          max="20"
                          {...register("maxAttempts", { valueAsNumber: true })}
                          className="min-h-11 w-full rounded-lg border border-slate-700 bg-slate-50 px-3.5 text-sm text-slate-900 outline-none focus:border-amber-500"
                        />
                      </label>
                      <label className="space-y-2 sm:col-span-2">
                        <span className="text-sm font-semibold text-slate-700">
                          Deskripsi
                        </span>
                        <textarea
                          rows={2}
                          {...register("description")}
                          className="w-full rounded-lg border border-slate-700 bg-slate-50 px-3.5 py-3 text-sm text-slate-900 outline-none focus:border-amber-500"
                        />
                      </label>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0 flex-1 basis-48">
                        <h3 className="text-sm font-bold text-slate-900">
                          Soal kuis
                        </h3>
                        <p className="mt-1 text-xs text-slate-500">
                          Minimal satu soal dengan tepat satu jawaban benar.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => append(newQuestion())}
                        className="inline-flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-emerald-700 px-3 text-xs font-bold text-emerald-800 hover:bg-emerald-50"
                      >
                        <Plus className="h-3.5 w-3.5" /> Tambah soal
                      </button>
                    </div>
                    {fields.map((field, index) => (
                      <QuestionCard
                        key={field.id}
                        index={index}
                        control={control}
                        register={register}
                        setValue={setValue}
                        onRemove={() => remove(index)}
                      />
                    ))}
                    {fields.length === 0 && (
                      <div className="mt-3 rounded-xl border border-dashed border-slate-300 px-5 py-6 text-center">
                        <FileQuestion className="mx-auto h-6 w-6 text-slate-500" />
                        <p className="mt-3 text-sm font-semibold text-slate-700">
                          Belum ada soal
                        </p>
                      </div>
                    )}
                    </fieldset>
                    <label className="flex items-center gap-3 rounded-lg border border-slate-700 px-4 py-3">
                      <input
                        type="checkbox"
                        disabled={canPublishContent === false} {...register("isPublished")}
                        className="h-4 w-4 accent-amber-500"
                      />
                      <span className="text-sm font-semibold text-slate-700">
                        Terbitkan kuis untuk peserta
                      </span>
                    </label>
                  </>
                )}
              </div>
            )}
            <footer className="mt-6 flex flex-col-reverse gap-2 border-t border-slate-200 pt-5 sm:flex-row sm:justify-end">
              {canDelete && <button type="button" onClick={deleteQuiz} disabled={mutation.isPending || !lessonQuery.result?.updatedAt}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-rose-200 px-3 text-sm font-semibold text-rose-800 hover:bg-rose-50 sm:mr-auto">
                <Trash2 size={16} aria-hidden/>Hapus kuis
              </button>}
              <button
                type="button"
                onClick={onClose}
                disabled={mutation.isPending}
                className="min-h-11 rounded-lg px-4 text-sm font-semibold text-slate-700 hover:bg-slate-200 disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={
                  mutation.isPending ||
                  lessonQuery.query.isLoading ||
                  (enabled && fields.length === 0)
                }
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-amber-500 px-5 text-sm font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
              >
                {mutation.isPending ? (
                  <LoaderCircle className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}{" "}
                Simpan kuis
              </button>
            </footer>
          </fieldset>
        </form>
      </div>
    </div>
  );
}
