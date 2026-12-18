import { formatMarkerTime } from "../../../shared/lesson-markers";
import { useGetIdentity } from "@refinedev/core";
import { Link, useSearchParams } from "react-router-dom";
import { CheckCircle2, Circle, Clock3, Play, TrendingUp } from "lucide-react";
import { completedPercentage, programProgress } from "@/lib/learning-progress";
import { useLearningData } from "@/lib/useLearningData";
import { LearningSyncNotice } from '@/components/ui/LearningSyncNotice';
import { ParticipantAssessments } from './ParticipantAssessments';
import { DashboardState } from '@/components/ui/DashboardState';
import {
  getLessonsForProgram,
  useParticipantPortalData,
} from "./useParticipantPortalData";

export function ProgressPage() {
  const { data: identity } = useGetIdentity<{ id: string }>();
  const userId = identity?.id || "";
  const { programs, lessons, isError, isLoading, refetch, isRefreshing } = useParticipantPortalData({ includeAgenda: false });
  const learning = useLearningData(userId);
  const { progress } = learning;
  const [params, setParams] = useSearchParams();
  const filter = params.get("aktivitas") || "all";
  const setFilter = (value: string) => {
    const updated = new URLSearchParams(params);
    if (value === "all") updated.delete("aktivitas");
    else updated.set("aktivitas", value);
    setParams(updated, { replace: true, preventScrollReset: true });
  };
  const enrolledIds = new Set(
    learning.enrollments
      .filter((item) => item.status !== "dropped")
      .map((item) => item.programId),
  );
  const relevantPrograms = programs.filter(
    (program) =>
      enrolledIds.has(program.id) ||
      lessons.some(
        (lesson) =>
          lesson.programId === program.id &&
          progress.some((item) => item.lessonId === lesson.id),
      ),
  );
  const relevantLessons = lessons.filter((lesson) =>
    relevantPrograms.some((program) => program.id === lesson.programId),
  );
  const completed = relevantLessons.filter((lesson) =>
    progress.some((item) => item.lessonId === lesson.id && item.isCompleted),
  );
  const active = relevantLessons.filter((lesson) =>
    progress.some(
      (item) =>
        item.lessonId === lesson.id &&
        !item.isCompleted,
    ),
  );
  const percentage = completedPercentage(completed.length, relevantLessons.length);
  const lessonIds = new Set(relevantLessons.map(lesson => lesson.id));
  const activity = progress.filter(item => lessonIds.has(item.lessonId))
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
    .filter((item) => {
      if (filter === "done") return item.isCompleted;
      if (filter === "active") return !item.isCompleted;
      return true;
    });

  if (isError || isLoading || learning.loading || learning.error) return <div className="space-y-6">
    <h1 className="text-2xl font-bold">Progres Belajar</h1>
    <LearningSyncNotice {...learning} />
    {isError ? <DashboardState error="Progres per program belum dapat dimuat." busy={isRefreshing} onRetry={refetch} />
      : !learning.error && <DashboardState loading="Memuat progres…" />}
  </div>;

  return (
    <div className="space-y-6">
      <LearningSyncNotice {...learning} />
      <header>
        <h1 className="break-words text-2xl font-bold tracking-tight text-slate-950">
          Progres Belajar
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
          Lihat capaian lintas program dan lanjutkan materi yang belum selesai.
        </p>
      </header>
      <ParticipantAssessments userId={userId} />
      <section className="grid gap-4 rounded-2xl border border-stone-200 bg-white p-5 sm:grid-cols-[12rem_minmax(0,1fr)] sm:items-center sm:p-6">
        <div
          className="mx-auto flex h-36 w-36 items-center justify-center rounded-full bg-[conic-gradient(var(--color-accent)_var(--progress),var(--color-paper-2)_0)] p-3"
          style={
            { "--progress": `${percentage * 3.6}deg` } as React.CSSProperties
          }
        >
          <div className="flex h-full w-full flex-col items-center justify-center rounded-full bg-white">
            <span className="text-3xl font-bold text-slate-950">
              {percentage}%
            </span>
            <span className="mt-1 text-[11px] font-semibold text-slate-500">
              keseluruhan
            </span>
          </div>
        </div>
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-emerald-800">
            Capaian Anda
          </p>
          <h2 className="mt-2 text-xl font-bold text-slate-950">
            {completed.length} pertemuan telah selesai
          </h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            {active.length > 0
              ? `${active.length} pertemuan sedang dipelajari dan dapat dilanjutkan.`
              : "Belum ada materi yang sedang berjalan."}
          </p>
          <div className="mt-4 grid grid-cols-3 gap-2">
            <div className="rounded-lg bg-stone-100 p-3">
              <p className="text-lg font-bold">{relevantPrograms.length}</p>
              <p className="text-[11px] text-slate-500">Program</p>
            </div>
            <div className="rounded-lg bg-stone-100 p-3">
              <p className="text-lg font-bold">{active.length}</p>
              <p className="text-[11px] text-slate-500">Berjalan</p>
            </div>
            <div className="rounded-lg bg-stone-100 p-3">
              <p className="text-lg font-bold">{completed.length}</p>
              <p className="text-[11px] text-slate-500">Selesai</p>
            </div>
          </div>
        </div>
      </section>
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {relevantPrograms.map((program) => {
          const programLessons = getLessonsForProgram(lessons, program.id);
          const info = programProgress(programLessons, progress);
          return (
            <article
              key={program.id}
              className="min-w-0 rounded-xl border border-stone-200 bg-white p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-slate-950">
                    <Link className="hover:underline" to={"/belajar/program/" + program.id}>{program.title}</Link>
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    {info.completedCount} dari {info.totalCount} pertemuan
                  </p>
                </div>
                <span className="text-sm font-bold text-emerald-800">
                  {info.percentage}%
                </span>
              </div>
              <div className="mt-4 h-2 overflow-hidden rounded-full bg-stone-100">
                <div
                  className="h-full rounded-full bg-emerald-700"
                  style={{ width: `${info.percentage}%` }}
                />
              </div>
              <div className="mt-4 flex max-h-48 flex-col gap-1 overflow-y-auto">
                {programLessons.map((lesson) => {
                  const item = progress.find(
                    (entry) => entry.lessonId === lesson.id,
                  );
                  return (
                    <Link
                      key={lesson.id}
                      to={`/belajar/lesson/${lesson.id}`}
                      className="flex min-h-11 shrink-0 items-center gap-3 rounded-lg px-2 py-2 text-xs text-slate-600 hover:bg-stone-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
                    >
                      {item?.isCompleted ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
                      ) : item ? (
                        <Play className="h-4 w-4 shrink-0 text-amber-800" />
                      ) : (
                        <Circle className="h-4 w-4 shrink-0 text-stone-300" />
                      )}
                      <span className="min-w-0 flex-1 break-words">
                        {lesson.sequence}. {lesson.title}
                      </span>
                      {item?.lastPositionSeconds ? (
                        <span className="shrink-0 text-[10px] text-slate-600">
                          {formatMarkerTime(item.lastPositionSeconds)}
                        </span>
                      ) : null}
                    </Link>
                  );
                })}
              </div>
            </article>
          );
        })}
        {relevantPrograms.length === 0 && (
          <div className="rounded-xl border border-dashed border-stone-300 bg-white px-5 py-10 text-center xl:col-span-2">
            <TrendingUp className="mx-auto h-7 w-7 text-slate-600" />
            <p className="mt-3 text-sm font-bold text-slate-800">
              Belum ada progres yang tercatat
            </p>
            <Link
              to="/belajar"
              className="mt-3 inline-flex min-h-10 items-center text-xs font-bold text-emerald-800"
            >
              Pilih kajian untuk mulai
            </Link>
          </div>
        )}
      </section>
      <section className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-950">
              Aktivitas terakhir
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Posisi dan penyelesaian materi disinkronkan ke akun Anda. Akun demo memakai data lokal perangkat ini.
            </p>
          </div>
          <div role="group" aria-label="Filter aktivitas" className="grid grid-cols-3 gap-1 rounded-lg bg-stone-100 p-1">
            {(
              [
                ["all", "Semua"],
                ["active", "Berjalan"],
                ["done", "Selesai"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setFilter(value)}
                aria-pressed={filter === value}
                className={`min-h-11 rounded-md px-1 text-xs font-bold ${filter === value ? "bg-white text-emerald-900 shadow-xs" : "text-slate-600 hover:text-slate-900"}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-5 divide-y divide-stone-200">
          {activity.map((item) => {
            const lesson = lessons.find((entry) => entry.id === item.lessonId);
            if (!lesson) return null;
            return (
              <div
                key={item.id}
                className="flex flex-col gap-3 py-4 first:pt-0 sm:flex-row sm:items-center"
              >
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${item.isCompleted ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}
                >
                  {item.isCompleted ? (
                    <CheckCircle2 className="h-4 w-4" />
                  ) : (
                    <Clock3 className="h-4 w-4" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-slate-900">
                    {lesson.title}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {item.isCompleted
                      ? "Ditandai selesai"
                      : item.lastPositionSeconds ? "Posisi " + formatMarkerTime(item.lastPositionSeconds) : "Sedang dipelajari"}{" "}
                    · {new Date(item.updatedAt).toLocaleDateString("id-ID")}
                  </p>
                </div>
                <Link
                  to={`/belajar/lesson/${lesson.id}`}
                  className="inline-flex min-h-11 items-center justify-center whitespace-nowrap rounded-lg border border-stone-300 px-3 text-xs font-bold text-slate-700 hover:bg-stone-100"
                >
                  Buka materi
                </Link>
              </div>
            );
          })}
          {activity.length === 0 && (
            <p className="py-8 text-center text-sm text-slate-500">
              Belum ada aktivitas untuk filter ini.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
