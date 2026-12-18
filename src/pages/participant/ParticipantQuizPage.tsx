import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useGetIdentity } from '@refinedev/core';
import { QuizComponent } from '../../components/public/QuizComponent';

export function ParticipantQuizPage() {
  const { id = '' } = useParams();
  const [params] = useSearchParams();
  const { data: identity, isLoading, refetch } = useGetIdentity<{ id: string }>();
  return <div className="space-y-5">
    <Link className="inline-flex min-h-11 items-center text-sm font-semibold text-emerald-800 underline" to={params.has('attempt') ? '/belajar/progres?evaluasi=riwayat#evaluasi' : '/belajar/progres#evaluasi'}>Kembali ke progres & evaluasi</Link>
    <header><h1 className="text-2xl font-bold text-slate-950">Evaluasi belajar</h1><p className="mt-2 text-sm leading-6 text-slate-600">Lanjutkan kuis atau lihat hasil percobaan Anda. Versi penilaian lama tetap terpisah dari revisi program terbaru.</p></header>
    {isLoading ? <p role="status">Memuat akun…</p>
      : !identity?.id ? <p role="alert">Akun belum dapat dimuat. <button type="button" className="dash-link" onClick={() => void refetch()}>Coba lagi</button></p>
      : identity.id.startsWith('demo-') ? <p>Masuk dengan akun peserta untuk membuka evaluasi dan nilai.</p>
      : <QuizComponent key={identity.id} quizId={id} historyContext initialAttemptId={params.get('attempt') || undefined} />}
  </div>;
}
