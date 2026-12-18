import { AppImage } from "@/components/ui/AppImage";
import { useGetIdentity } from "@refinedev/core";
import { matchesDiscoverySearch, useDiscoveryFilters } from "@/lib/public-discovery";
import { Link } from "react-router-dom";
import {
  BookOpen,
  Check,
  ChevronRight,
  CirclePlus,
  Search,
} from "lucide-react";
import { confirmUnfollow, programProgress } from "@/lib/learning-progress";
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
  const { params, change, search: query, setSearch: setQuery } = useDiscoveryFilters();
  const filter = params.get("tab") === "selesai" ? "completed" : params.get("tab") === "tersedia" ? "available" : "mine";
  const setFilter = (value: string) => change({ tab: value === "completed" ? "selesai" : value === "available" ? "tersedia" : "" }, true);
  const statuses = new Map(learning.enrollments.map(item => [item.programId, item.status]));
  const visible = programs.map(program => {
    const status = statuses.get(program.id);
    const enrolled = status === "active" || status === "completed";
    const info = programProgress(getLessonsForProgram(lessons, program.id), learning.progress);
    return { program, info, enrolled, status };
  }).filter(({ program, enrolled, info, status }) => {
    if (!matchesDiscoverySearch(query, [program.title, program.description, program.instructor])) return false;
    if (filter === "mine") return enrolled;
    if (filter === "completed") return status === "completed" || (status !== "dropped" && info.finished);
    return !enrolled;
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
          <CirclePlus className="h-4 w-4" /> Katalog kajian
        </Link>
      </header>
      <section className="rounded-xl border border-stone-200 bg-white p-3">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">Cari kajian</span>
            <Search className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Cari judul atau topik kajian"
              className="min-h-11 w-full rounded-lg border border-stone-300 bg-stone-50 pl-10 pr-3 text-sm outline-none placeholder:text-slate-500 focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20"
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
                className={`min-h-11 rounded-md px-1.5 text-xs font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 ${filter === value ? "bg-white text-emerald-900 shadow-xs" : "text-slate-600 hover:text-slate-900"}`}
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
          {visible.map(({ program, info, enrolled, status }) => {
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
                      {status === "completed" ? "Pendaftaran selesai" : enrolled ? "Diikuti" : "Tersedia"}
                    </span>
                    <h2 className="mt-3 break-words text-lg font-bold text-slate-950 group-hover:text-emerald-800">
                      <Link to={`/belajar/program/${program.id}`} className="hover:underline">{program.title}</Link>
                    </h2>
                  </div>
                  {program.coverImage
                    ? <AppImage src={program.coverImage} className="h-16 w-16 shrink-0 rounded-lg object-cover" alt="" kind="program" />
                    : <BookOpen className="h-5 w-5 shrink-0 text-emerald-800" />}
                </div>
                <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-600">
                  {program.description || "Deskripsi program belum tersedia."}
                </p>
                {info.totalCount ? <div className="mt-5">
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
                </div> : <p className="mt-3 text-sm text-slate-600">Belum ada pertemuan terbit.</p>}
                <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-1 pt-4">
                  {enrolled && info.next && status !== "completed" && <Link to={"/belajar/lesson/" + info.next.id}
                    className="portal-button portal-button--primary">
                    {info.started ? "Lanjutkan belajar" : "Mulai belajar"} <ChevronRight size={16} />
                  </Link>}
                  {!enrolled && <button type="button" className="portal-button portal-button--primary"
                    onClick={() => void learning.follow(program.id)} disabled={learning.pending || learning.loading}>Ikuti kajian</button>}
                  <Link to={"/belajar/program/" + program.id} className="dash-link">Lihat daftar pertemuan</Link>
                  {enrolled && <button type="button" disabled={learning.pending || learning.loading}
                    className="min-h-11 text-sm text-slate-600 hover:text-rose-800 hover:underline"
                    onClick={() => { if (confirmUnfollow(program.title)) void learning.follow(program.id); }}>
                    Berhenti mengikuti
                  </button>}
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
