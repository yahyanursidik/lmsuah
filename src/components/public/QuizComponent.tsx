import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchWrapper } from '../../providers/dataProvider';

interface QuizProps {
  quizId: string;
  historyContext?: boolean;
  initialAttemptId?: string;
}

interface QuizOption {
  id: string;
  text: string;
}

interface QuizQuestion {
  id: string;
  text: string;
  options: QuizOption[];
}

interface QuizData {
  id: string;
  title: string;
  description?: string;
  passingScore: number;
  maxAttempts: number;
  canStartAttempt?: boolean;
  questions: QuizQuestion[];
}

interface QuizAttempt {
  id: string;
  status: 'in_progress' | 'submitted';
  score?: number;
  passed?: boolean;
  reviewAvailable?: boolean;
  reviewMessage?: string;
  review?: Array<{ questionId: string; text: string; explanation?: string; chosenAnswerText: string | null; correctAnswerText: string | null; isCorrect: boolean }>;
}

const errorMessage = (error: unknown) =>
  error && typeof error === 'object' && 'message' in error ? String(error.message) : 'Terjadi kesalahan yang tidak diketahui';

function readDraft(attemptId: string, questions: QuizQuestion[]): Record<string, string> {
  try {
    const draft = JSON.parse(sessionStorage.getItem('quiz-answers:' + attemptId) || '{}');
    return Object.fromEntries(questions.flatMap(q =>
      q.options.some(option => option.id === draft?.[q.id]) ? [[q.id, draft[q.id]]] : []
    ));
  } catch { return {}; }
}

async function fetchResult(quizId: string, id: string): Promise<QuizAttempt> {
  const response = await fetchWrapper('/api/quizzes/' + quizId + '/attempts/' + id);
  const body = await response.json();
  if (!response.ok || body.data?.status !== 'submitted' || body.data?.id !== id) throw new Error('Hasil kuis belum dapat dimuat.');
  return body.data;
}

export function QuizComponent(props: QuizProps) {
  const { quizId, historyContext = false, initialAttemptId } = props;
  return <QuizSession key={JSON.stringify([quizId, historyContext, initialAttemptId])} {...props} />;
}

function QuizSession({ quizId, historyContext = false, initialAttemptId }: QuizProps) {
  const [quiz, setQuiz] = useState<QuizData | null>(null);
  const [attempt, setAttempt] = useState<QuizAttempt | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [draftFailed, setDraftFailed] = useState(false);
  const [history, setHistory] = useState<QuizAttempt[]>([]);
  const requestVersion = useRef(0);
  const openedInitialResult = useRef('');

  const loadQuiz = useCallback(() => {
    const version = ++requestVersion.current;
    return fetchWrapper(`/api/quizzes/${quizId}${historyContext ? '?history=1' : ''}`).then(async res => {
      if (!res.ok) throw new Error('Gagal memuat kuis');
      const json = await res.json();
      if (version !== requestVersion.current) return;
      if (!json.data?.title) throw new Error('Kuis tidak tersedia.');
      const historyResponse = await fetchWrapper('/api/quizzes/' + quizId + '/attempts');
      const historyBody = await historyResponse.json();
      if (version !== requestVersion.current) return;
      if (!historyResponse.ok || !Array.isArray(historyBody.data?.items)) throw new Error('Riwayat percobaan belum dapat dimuat.');
      const records: QuizAttempt[] = historyBody.data.items;
      const active = records.find(item => item.status === 'in_progress');
      let selected = active;
      if (initialAttemptId && openedInitialResult.current !== initialAttemptId) {
        if (!records.some(item => item.id === initialAttemptId && item.status === 'submitted')) {
          throw new Error('Hasil percobaan ini tidak ditemukan. Buka kembali riwayat evaluasi Anda.');
        }
        selected = await fetchResult(quizId, initialAttemptId);
        if (version !== requestVersion.current) return;
        openedInitialResult.current = initialAttemptId;
      }
      const questions = json.data.questions || [];
      setQuiz({ ...json.data, questions });
      setHistory(records);
      setAttempt(selected || null);
      setAnswers(active ? readDraft(active.id, questions) : {});
    }).catch((error: unknown) => {
      if (version === requestVersion.current) setError(errorMessage(error));
    }).finally(() => {
      if (version === requestVersion.current) setLoading(false);
    });
  }, [quizId, historyContext, initialAttemptId]);

  useEffect(() => {
    void loadQuiz();
    return () => { requestVersion.current += 1; };
  }, [loadQuiz]);

  const fetchQuiz = () => {
    setLoading(true);
    setQuiz(null);
    setError('');
    return loadQuiz();
  };

  const showResult = async (id: string) => {
    const version = ++requestVersion.current;
    setLoading(true);
    try {
      setError('');
      const result = await fetchResult(quizId, id);
      if (version === requestVersion.current) setAttempt(result);
    } catch (cause) { if (version === requestVersion.current) setError(errorMessage(cause)); }
    finally { if (version === requestVersion.current) setLoading(false); }
  };

  const submittedCount = history.filter(item => item.status === 'submitted').length;
  const limitReached = !!quiz && submittedCount >= quiz.maxAttempts;
  const canStart = !!quiz && quiz.canStartAttempt !== false && !limitReached && quiz.questions.length > 0;
  const unanswered = quiz?.questions.filter(q => !answers[q.id]) || [];

  const handleStartAttempt = async () => {
    if (loading || !canStart || !quiz) return;
    const version = requestVersion.current;
    try {
      setLoading(true);
      setError('');
      const res = await fetchWrapper(`/api/quizzes/${quizId}/attempts`, { method: 'POST' });
      if (!res.ok) {
        const json = await res.json();
        throw new Error(json.error?.message || 'Gagal memulai kuis');
      }
      const json = await res.json();
      if (version !== requestVersion.current) return;
      setAttempt(json.data);
      setAnswers(readDraft(json.data.id, quiz.questions));
    } catch (error: unknown) {
      if (version === requestVersion.current) setError(errorMessage(error));
    } finally {
      if (version === requestVersion.current) setLoading(false);
    }
  };

  const handleSubmit = async () => {
    if (attempt?.status !== 'in_progress' || submitting || !quiz?.questions.length || unanswered.length) return;
    const version = requestVersion.current;

    try {
      setSubmitting(true);
      const payload = {
        answers: Object.entries(answers).map(([questionId, optionId]) => ({
          questionId,
          optionId,
        }))
      };

      setError('');
      const res = await fetchWrapper(`/api/quizzes/${quizId}/attempts/${attempt.id}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const json = await res.json();
        throw new Error(json.error?.message || 'Jawaban belum dapat dikirim.');
      }
      const json = await res.json();
      if (version !== requestVersion.current) return;
      setAttempt(json.data);
      try { sessionStorage.removeItem(`quiz-answers:${attempt.id}`); } catch { /* The server result remains authoritative. */ }
      setSubmitting(false);
      await showResult(json.data.id);
    } catch (error: unknown) {
      if (version === requestVersion.current) setError(errorMessage(error));
    } finally {
      if (version === requestVersion.current) setSubmitting(false);
    }
  };

  if (loading && !quiz) return <div className="p-8 text-center text-slate-500">Memuat Kuis...</div>;
  if (!quiz) return <div role="alert" className="p-4 text-rose-800">{error || 'Kuis tidak tersedia.'}<button type="button" onClick={fetchQuiz} className="ml-2 min-h-11 underline">Coba lagi</button></div>;

  if (attempt?.status === 'submitted') {
    return (
      <div className="bg-white border border-stone-200 rounded-2xl break-words p-4 sm:p-6 shadow-sm">
        <h2 className="text-xl font-bold text-slate-900 mb-2">Hasil Evaluasi</h2>
        {error && <p role="alert" className="text-rose-800">{error} <button className="min-h-11 font-semibold underline" onClick={() => void showResult(attempt.id)}>Muat ulang hasil</button></p>}
        <div className={`p-4 rounded-xl mb-4 ${attempt.passed ? 'bg-emerald-50 border border-emerald-200 text-emerald-800' : 'bg-red-50 border border-red-200 text-red-800'}`}>
          <div className="text-3xl font-extrabold mb-1">{attempt.score}%</div>
          <p className="font-medium">{attempt.passed ? 'Alhamdulillah, Anda Lulus!' : 'Nilai Anda belum mencapai standar kelulusan.'}</p>
        </div>
        <p className="my-4 text-sm text-slate-600">{attempt.reviewMessage || 'Memuat pembahasan hasil…'}</p>
        {attempt.reviewAvailable && <div className="my-5 space-y-4">{attempt.review?.map((item, index) => <article key={item.questionId} className="rounded-lg border border-stone-200 p-4"><h3 className="font-semibold text-slate-900">{index + 1}. {item.text}</h3><p className={`mt-2 text-sm font-semibold ${item.isCorrect ? 'text-emerald-800' : 'text-rose-800'}`}>{item.isCorrect ? 'Jawaban benar' : 'Jawaban belum tepat'}</p><p className="mt-2 text-sm text-slate-700">Jawaban Anda: {item.chosenAnswerText || 'Tidak dijawab'}</p><p className="mt-1 text-sm text-slate-700">Jawaban benar: {item.correctAnswerText || '—'}</p>{item.explanation && <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-600">{item.explanation}</p>}</article>)}</div>}
        <button disabled={loading} onClick={() => { setAttempt(null); void fetchQuiz(); }} className="min-h-11 px-4 py-2 bg-stone-100 text-stone-700 rounded-lg font-medium hover:bg-stone-200 transition-colors">Tutup Hasil</button>
      </div>
    );
  }

  if (attempt?.status === 'in_progress') {
    return (
      <div className="bg-white border border-stone-200 rounded-2xl break-words p-4 sm:p-6 shadow-sm space-y-6">
        {error && <p role="alert" className="text-rose-800">{error} Jawaban Anda tetap tersimpan di formulir ini.</p>}
        <div className="flex flex-wrap gap-2 justify-between items-center pb-4 border-b border-stone-100">
          <h2 className="text-lg font-bold text-slate-900">{quiz.title}</h2>
          <span className="px-3 py-1 bg-emerald-100 text-emerald-800 rounded-full text-xs font-bold">Sedang Mengerjakan</span>
        </div>
        
        <div className="space-y-2">
          <p role="status" className="text-sm font-bold text-emerald-900">{quiz.questions.length - unanswered.length} dari {quiz.questions.length} soal dijawab</p>
          <p className="text-sm text-slate-600">{draftFailed ? 'Draf tidak dapat disimpan. Tetap di halaman ini sampai jawaban dikirim.' : 'Draf hanya tersimpan di tab ini. Kirim jawaban agar nilai tersimpan di akun Anda.'}</p>
        </div>
        <div className="space-y-8">
          {quiz.questions.map((q, idx) => (
            <fieldset key={q.id} disabled={submitting} id={"soal-" + q.id} className="min-w-0 space-y-3">
              <legend className="mb-3 font-semibold text-slate-800">{idx + 1}. {q.text}</legend>
              <div className="space-y-2 sm:pl-4">
                {q.options.map((opt) => (
                  <label key={opt.id} className="flex min-h-11 items-center gap-3 p-3 border border-stone-200 has-checked:bg-emerald-50 has-checked:border-emerald-700 rounded-xl cursor-pointer hover:bg-stone-50 transition-colors">
                    <input
                      type="radio"
                      name={`question-${q.id}`}
                      value={opt.id}
                      checked={answers[q.id] === opt.id}
                      onChange={() => { const next = { ...answers, [q.id]: opt.id }; setAnswers(next); try { sessionStorage.setItem(`quiz-answers:${attempt.id}`, JSON.stringify(next)); } catch { setDraftFailed(true); } }}
                      className="w-4 h-4 shrink-0 accent-emerald-700 text-emerald-600 border-stone-300 focus:ring-emerald-500"
                    />
                    <span className="text-sm text-slate-700">{opt.text}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
        </div>

        <div className="pt-6 border-t border-stone-100 flex flex-wrap gap-2 justify-end">
          {unanswered.length > 0 && <button type="button" className="min-h-11 text-sm font-semibold text-emerald-800 underline"
            onClick={() => document.getElementById('soal-' + unanswered[0]?.id)?.querySelector('input')?.focus()}>
            Ke soal yang belum dijawab ({unanswered.length})
          </button>}
          <button 
            onClick={handleSubmit} 
            disabled={submitting || unanswered.length > 0 || quiz.questions.length === 0}
            className="px-6 py-2.5 bg-emerald-700 text-white rounded-xl font-bold hover:bg-emerald-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {submitting ? 'Menyimpan...' : 'Kirim jawaban'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white border border-stone-200 rounded-2xl break-words p-4 sm:p-6 shadow-sm text-center space-y-4">
      <h2 className="text-xl font-bold text-slate-900">{quiz.title}</h2>
      <p className="text-slate-600 text-sm max-w-md mx-auto">{quiz.description || 'Evaluasi pemahaman Anda terhadap materi ini.'}</p>
      <div className="flex justify-center gap-4 text-xs font-medium text-slate-500 py-4">
        <span>Nilai kelulusan {quiz.passingScore}%</span>
        <span>Maksimal {quiz.maxAttempts} percobaan</span>
      </div>
      {quiz.canStartAttempt === false && <p role="status" className="text-sm text-slate-600">Versi ini hanya untuk melanjutkan percobaan yang sudah dimulai atau melihat hasil. Percobaan baru mengikuti versi program saat ini.</p>}
      {limitReached && <p role="status" className="text-sm font-medium text-slate-700">Batas percobaan tercapai. Anda dapat membuka hasil di bawah.</p>}
      {!quiz.questions.length && <p role="status">Belum ada soal yang tersedia.</p>}
      <button disabled={loading || !canStart} onClick={handleStartAttempt} className="px-8 py-3 bg-emerald-800 text-white rounded-xl font-bold hover:bg-emerald-900 transition-colors disabled:opacity-50">
        {loading ? 'Memuat…' : 'Mulai / Lanjutkan Kuis'}
      </button>
      {error && <p role="alert" className="text-rose-800">{error}</p>}
      {submittedCount > 0 && <section className="mt-4 border-t border-stone-200 pt-4">
        <h3 className="text-sm font-semibold">Riwayat percobaan</h3>
        <ul className="mt-2 divide-y divide-stone-200">
          {history.filter(item => item.status === 'submitted').map((item, index) =>
            <li className="flex flex-wrap items-center justify-between gap-2 py-2" key={item.id}>
              <span id={'number-' + item.id} className="text-sm text-slate-700">Percobaan ke-{submittedCount - index}</span>
              <button type="button" disabled={loading} onClick={() => void showResult(item.id)} aria-describedby={'number-' + item.id}
                className="min-h-11 rounded-lg border border-stone-300 px-3 text-sm font-semibold">
                Lihat hasil {item.score == null ? '' : item.score + '%'}
              </button>
            </li>)}
        </ul>
      </section>}
    </div>
  );
}
