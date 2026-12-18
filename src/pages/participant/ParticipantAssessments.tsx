import { useList } from '@refinedev/core';
import { Link, useSearchParams } from 'react-router-dom';
import { ErrorAlert } from '../../components/public/UIStates';
import { DataLoading } from '../../components/ui/DataLoading';
import { getErrorMessage } from '../../lib/error-message';

interface Assessment { id: string; quizId: string; title: string; score?: number | null; passed?: boolean | null; submittedAt?: string; startedAt?: string }

const dateTime = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' });

function AssessmentList({ items, history }: { items: Assessment[]; history: boolean }) {
  if (items.length === 0) return <p className="py-4 text-sm text-slate-600">
    {history ? 'Belum ada hasil evaluasi tersimpan.' : 'Tidak ada kuis yang sedang dikerjakan.'}
  </p>;
  // History arrives newest first. Count attempts within each quiz, across all pages.
  const totals = new Map<string, number>();
  const numbers = new Map<string, number>();
  if (history) {
    for (const item of [...items].reverse()) {
      const number = (totals.get(item.quizId) || 0) + 1;
      totals.set(item.quizId, number);
      numbers.set(item.id, number);
    }
  }
  return <ul className="divide-y divide-stone-200">
    {items.map(item => {
      const timestamp = history ? item.submittedAt : item.startedAt;
      const descriptionId = 'assessment-' + item.id;
      return <li key={item.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center">
        <div id={descriptionId} className="min-w-0 flex-1">
          <h3 className="break-words text-sm font-bold text-slate-900">{item.title}</h3>
          <p className="mt-1 text-xs leading-5 text-slate-600">
            {history ? 'Percobaan ke-' + numbers.get(item.id) : 'Dimulai'}
            {timestamp && Number.isFinite(Date.parse(timestamp)) && <> · <time dateTime={timestamp}>{dateTime.format(new Date(timestamp))}</time></>}
          </p>
          {history && <p className="mt-1 text-sm text-slate-600">Nilai {item.score ?? '—'}% · {item.passed ? 'Lulus' : 'Belum lulus'}</p>}
        </div>
        <Link className="inline-flex min-h-11 items-center justify-center rounded-lg border border-stone-300 px-3 text-sm font-semibold text-emerald-800"
          aria-describedby={descriptionId} to={'/belajar/kuis/' + item.quizId + (history ? '?attempt=' + item.id : '')}>
          {history ? 'Lihat hasil evaluasi' : 'Lanjutkan kuis'}
        </Link>
      </li>;
    })}
  </ul>;
}

export function ParticipantAssessments({ userId }: { userId: string }) {
  const [params, setParams] = useSearchParams();
  const history = params.get('evaluasi') === 'riwayat';
  const setHistory = (value: boolean) => {
    const updated = new URLSearchParams(params);
    if (value) updated.set('evaluasi', 'riwayat');
    else updated.delete('evaluasi');
    setParams(updated, { replace: true, preventScrollReset: true });
  };
  const demo = userId.startsWith('demo-');
  const { query, result } = useList<Assessment>({
    resource: history ? 'quizzes/history' : 'quizzes/active',
    pagination: { mode: 'off' },
    queryOptions: { enabled: Boolean(userId) && !demo, placeholderData: undefined, staleTime: 0 },
    meta: { learningUserId: userId },
  });
  return <section id="evaluasi" className="scroll-mt-24 space-y-4 rounded-xl border border-stone-200 bg-white p-5" aria-label="Kuis dan hasil evaluasi">
    <header>
      <h2 className="text-lg font-bold text-slate-950">Kuis & hasil evaluasi</h2>
      <p className="mt-1 text-sm leading-6 text-slate-600">Anda dapat melanjutkan kuis dan melihat nilai sebelumnya meski materi program diperbarui.</p>
      {!demo && userId && <button type="button" className="mt-2 min-h-11 text-sm font-semibold text-emerald-800 underline disabled:opacity-50"
        disabled={query.isFetching} onClick={() => void query.refetch()}>
        {query.isFetching ? 'Memperbarui evaluasi…' : 'Perbarui evaluasi'}
      </button>}
    </header>
    {demo ? <p className="text-sm text-slate-600">Gunakan akun peserta untuk menyimpan percobaan dan hasil kuis di server.</p> : <>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter evaluasi">
        {[false, true].map(value => <button type="button" key={String(value)} aria-pressed={history === value}
          className={'min-h-11 rounded-lg border px-3 text-sm font-semibold ' + (history === value ? 'border-emerald-500 bg-emerald-50 text-emerald-900' : 'border-stone-300 text-slate-700')}
          onClick={() => setHistory(value)}>{value ? 'Hasil sebelumnya' : 'Sedang dikerjakan'}</button>)}
      </div>
      {query.isLoading || !userId ? <DataLoading label="Memuat evaluasi Anda…" />
        : query.isError ? <ErrorAlert message={getErrorMessage(query.error, 'Evaluasi belum dapat dimuat.')} onRetry={() => void query.refetch()} />
        : <AssessmentList items={result.data} history={history} />}
    </>}
  </section>;
}
