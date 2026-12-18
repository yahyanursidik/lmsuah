import { useMemo, useState } from "react";
import { useGetIdentity } from "@refinedev/core";
import { Link } from "react-router-dom";
import {
  BookOpen,
  Check,
  ChevronRight,
  CirclePlus,
  Search,
} from "lucide-react";
import { getProgramProgress } from "@/lib/userStore";
import { DashboardState } from "@/components/ui/DashboardState";
import { useLearningData } from "@/lib/useLearningData";
import { LearningSyncNotice } from "@/components/ui/LearningSyncNotice";
import {
  getLessonsForProgram,
  useParticipantPortalData,
} from "./useParticipantPortalData";

export function MyProgramsPage() {
  const { data: identity } = useGetIdentity<{ id: string }>();
  const userId = identity?.id || "";
  const { programs, lessons, isLoading, isError, refetch, isRefreshing } = useParticipantPortalData({ includeAgenda: false });
  const learning = useLearningData(userId);
  const enrollments = learning.enrollments;
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"mine" | "available" | "completed">(
    "mine",
  );

  const enrolledIds = useMemo(
    () =>
      new Set(
        enrollments
          .filter((item) => item.status === "active")
          .map((item) => item.programId),
      ),
    [enrollments],
  );

  const visible = programs.filter((program) => {
    const programLessons = getLessonsForProgram(lessons, program.id);
    const info = getProgramProgress(userId, programLessons);
    const matchesQuery = `${program.title} ${program.description || ""}`
      .toLowerCase()
      .includes(query.trim().toLowerCase());
    if (!matchesQuery) return false;
    if (filter === "mine") return enrolledIds.has(program.id);
    if (filter === "completed")
      return programLessons.length > 0 && info.percentage === 100;
    return !enrolledIds.has(program.id);
  });

  return (
    <div className="space-y-6">
      <LearningSyncNotice {...learning} />
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="break-words text-2xl font-bold tracking-tight text-slate-950">
            Kajian Saya
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
            Kelola program yang diikuti dan lanjutkan pertemuan terakhir tanpa
            mencari ulang.
          </p>
        </div>
        <Link
          to="/belajar/katalog"
          className="inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-stone-300 bg-white px-4 text-sm font-bold text-slate-700 hover:bg-stone-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
        >
          <CirclePlus className="h-4 w-4" /> Katalog publik
        </Link>
      </header>
      <section className="rounded-xl border border-stone-200 bg-white p-3">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">Cari kajian</span>
            <Search className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Cari judul atau topik kajian"
              className="min-h-11 w-full rounded-lg border border-stone-300 bg-stone-50 pl-10 pr-3 text-sm outline-none placeholder:text-slate-400 focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20"
            />
          </label>
          <div
            className="grid grid-cols-3 gap-1 rounded-lg bg-stone-100 p-1"
            role="group"
            aria-label="Filter program"
          >
            {(
              [
                ["mine", "Diikuti"],
                ["available", "Tersedia"],
                ["completed", "Selesai"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setFilter(value)}
                aria-pressed={filter === value}
                className={`min-h-10 whitespace-nowrap rounded-md px-3 text-xs font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 ${filter === value ? "bg-white text-emerald-900 shadow-xs" : "text-slate-500 hover:text-slate-900"}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </section>
      {isError ? <DashboardState error="Daftar kajian belum dapat dimuat." busy={isRefreshing} onRetry={refetch} />
      : isLoading || learning.loading ? (
        <DashboardState loading="Memuat kajian…" />
      ) : learning.error ? null : visible.length === 0 && query.trim() ? (
        <div className="py-6 text-center"><p role="status">Tidak ada kajian yang cocok.</p>
          <button type="button" className="portal-button mt-3" onClick={() => setQuery("")}>Hapus pencarian</button></div>
      ) : visible.length > 0 ? (
        <div className="grid gap-4 xl:grid-cols-2">
          {visible.map((program) => {
            const programLessons = getLessonsForProgram(lessons, program.id);
            const info = getProgramProgress(userId, programLessons);
            const enrolled = enrolledIds.has(program.id);
            return (
              <article
                key={program.id}
                className="flex min-w-0 flex-col rounded-2xl border border-stone-200 bg-white p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span
                      className={`inline-flex min-h-7 items-center gap-1 rounded-md px-2 text-[11px] font-bold ${enrolled ? "bg-emerald-50 text-emerald-800" : "bg-stone-100 text-slate-600"}`}
                    >
                      {enrolled && <Check className="h-3 w-3" />}
                      {enrolled ? "Diikuti" : "Tersedia"}
                    </span>
                    <h2 className="mt-3 break-words text-lg font-bold text-slate-950 group-hover:text-emerald-800">
                      <Link to={`/belajar/program/${program.id}`} className="hover:underline">{program.title}</Link>
                    </h2>
                  </div>
                  <BookOpen className="h-5 w-5 shrink-0 text-emerald-800" />
                </div>
                <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-600">
                  {program.description || "Deskripsi program belum tersedia."}
                </p>
                <div className="mt-5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-500">
                      Progres
                    </span>
                    <span className="font-bold text-slate-900">
                      {info.completedCount}/{info.totalCount} ·{" "}
                      {info.percentage}%
                    </span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-stone-100">
                    <div
                      className="h-full rounded-full bg-emerald-700"
                      style={{ width: `${info.percentage}%` }}
                    />
                  </div>
                </div>
                <div className="mt-auto flex flex-col flex-wrap gap-2 pt-5 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => void learning.follow(program.id)}
                    disabled={learning.pending || learning.loading}
                    className={`inline-flex min-h-11 items-center justify-center whitespace-nowrap rounded-lg px-4 text-xs font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 ${enrolled ? "border border-stone-300 text-slate-700 hover:bg-stone-100" : "bg-emerald-700 text-white hover:bg-emerald-800"}`}
                  >
                    {enrolled ? "Berhenti mengikuti" : "Ikuti kajian"}
                  </button>
                  <Link to={`/belajar/program/${program.id}`} className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-slate-900 px-4 text-xs font-bold text-white hover:bg-slate-800">
                    Lihat daftar pertemuan{" "}
                    <ChevronRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <section className="rounded-2xl border border-dashed border-stone-300 bg-white px-5 py-12 text-center">
          <BookOpen className="mx-auto h-7 w-7 text-slate-400" />
          <h2 className="mt-4 text-base font-bold text-slate-900">
            {filter === "mine"
              ? "Belum ada kajian yang diikuti"
              : filter === "completed"
                ? "Belum ada program yang selesai"
                : "Tidak ada program yang cocok"}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
            {filter === "mine"
              ? "Buka tab Tersedia untuk memilih program dari konten terbaru."
              : "Ubah filter atau kata pencarian untuk melihat program lain."}
          </p>
          {filter === "mine" && (
            <button
              type="button"
              onClick={() => setFilter("available")}
              className="mt-4 min-h-11 rounded-lg bg-emerald-700 px-4 text-sm font-bold text-white hover:bg-emerald-800"
            >
              Lihat program tersedia
            </button>
          )}
        </section>
      )}
    </div>
  );
}
