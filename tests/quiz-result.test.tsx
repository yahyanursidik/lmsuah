import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { QuizComponent } from '../src/components/public/QuizComponent';
import { fetchWrapper } from '../src/providers/dataProvider';

vi.mock('../src/providers/dataProvider', () => ({ fetchWrapper: vi.fn() }));
const request = vi.mocked(fetchWrapper);
const quiz = { id: 'quiz-1', title: 'Evaluasi Tauhid', passingScore: 70, maxAttempts: 1, questions: [{ id: 'q1', text: 'Pertanyaan 1', options: [{ id: 'o1', text: 'Opsi A' }, { id: 'o2', text: 'Opsi B' }] }] };
beforeEach(() => { request.mockReset(); sessionStorage.clear(); });

describe('Participant quiz history and explanations', () => {
  it('blocks new attempts when history fails, then recovers and enforces the limit', async () => {
    request.mockResolvedValueOnce(Response.json({ data: quiz }))
      .mockRejectedValueOnce(new Error('Riwayat terputus'))
      .mockResolvedValueOnce(Response.json({ data: quiz }))
      .mockResolvedValueOnce(Response.json({ data: { items: [{ id: 'done', status: 'submitted', score: 90 }] } }));
    render(<QuizComponent quizId="quiz-1" />);
    expect(await screen.findByText('Riwayat terputus')).toBeDefined();
    expect(screen.queryByRole('button', { name: /Mulai/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Coba lagi' }));
    expect(await screen.findByText(/Batas percobaan tercapai/)).toBeDefined();
    expect((screen.getByRole('button', { name: /Mulai/ }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByRole('button', { name: 'Lihat hasil 90%' })).toBeDefined();
    expect(request.mock.calls.every(([, options]) => options?.method !== 'POST')).toBe(true);
  });

  it('ignores stale questions and options in a tab draft and focuses the missing answer', async () => {
    sessionStorage.setItem('quiz-answers:active', JSON.stringify({ q1: 'removed', obsolete: 'o2' }));
    request.mockResolvedValueOnce(Response.json({ data: quiz }))
      .mockResolvedValueOnce(Response.json({ data: { items: [{ id: 'active', status: 'in_progress' }] } }));
    render(<QuizComponent quizId="quiz-1" />);
    expect(await screen.findByText('0 dari 1 soal dijawab')).toBeDefined();
    const send = screen.getByRole('button', { name: 'Kirim jawaban' }) as HTMLButtonElement;
    expect(send.disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: /Ke soal/ }));
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'Opsi A' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Opsi B' }));
    expect(send.disabled).toBe(false);
    expect(JSON.parse(sessionStorage.getItem('quiz-answers:active')!)).toEqual({ q1: 'o2' });
  });

  it('can retry the initial result without opening or creating a different attempt', async () => {
    const attempts = { items: [{ id: 'prior', status: 'submitted', score: 60 }] };
    request.mockResolvedValueOnce(Response.json({ data: quiz }))
      .mockResolvedValueOnce(Response.json({ data: attempts }))
      .mockRejectedValueOnce(new Error('Belum terhubung'))
      .mockResolvedValueOnce(Response.json({ data: quiz }))
      .mockResolvedValueOnce(Response.json({ data: attempts }))
      .mockResolvedValueOnce(Response.json({ data: { ...attempts.items[0], passed: false } }));
    render(<QuizComponent quizId="quiz-1" historyContext initialAttemptId="prior" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Coba lagi' }));
    expect(await screen.findByText('Hasil Evaluasi')).toBeDefined();
    expect(screen.getByText('60%')).toBeDefined();
    expect(request.mock.calls.every(([, options]) => options?.method !== 'POST')).toBe(true);
  });

  it('opens a previous result without creating another attempt', async () => {
    request.mockImplementation(async url => {
      if (String(url).endsWith('/attempts')) return Response.json({ data: { items: [{ id: 'attempt-1', status: 'submitted', score: 80 }] } });
      if (String(url).endsWith('/attempts/attempt-1')) return Response.json({ data: { id: 'attempt-1', status: 'submitted', score: 80, passed: true, reviewAvailable: true, reviewMessage: 'Pembahasan tersedia.', review: [{ questionId: 'q1', text: 'Pertanyaan 1', explanation: 'Penjelasan terverifikasi', chosenAnswerText: 'Opsi A', correctAnswerText: 'Opsi A', isCorrect: true }] } });
      return Response.json({ data: quiz });
    });
    render(<QuizComponent quizId="quiz-1" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Lihat hasil 80%' }));
    expect(await screen.findByText('Penjelasan terverifikasi')).toBeDefined();
    expect(screen.getByText('Jawaban benar: Opsi A')).toBeDefined();
    expect(request.mock.calls.every(([, options]) => options?.method !== 'POST')).toBe(true);
  });
  it('shows the retry policy without fabricating a correct answer', async () => {
    request.mockImplementation(async url => {
      if (String(url).endsWith('/attempts')) return Response.json({ data: { items: [{ id: 'a1', status: 'submitted', score: 50 }] } });
      if (String(url).endsWith('/attempts/a1')) return Response.json({ data: { id: 'a1', status: 'submitted', score: 50, passed: false, reviewAvailable: false, review: [], reviewMessage: 'Masih ada kesempatan percobaan. Pembahasan belum tersedia.' } });
      return Response.json({ data: quiz });
    });
    render(<QuizComponent quizId="quiz-1" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Lihat hasil 50%' }));
    expect(await screen.findByText(/Masih ada kesempatan percobaan/)).toBeDefined();
    expect(screen.queryByText(/Jawaban benar:/)).toBeNull();
  });
  it('resumes an active attempt and restores its local draft answers', async () => {
    sessionStorage.setItem('quiz-answers:active', JSON.stringify({ q1: 'o2' }));
    request.mockImplementation(async url => String(url).endsWith('/attempts') ? Response.json({ data: { items: [{ id: 'active', status: 'in_progress' }] } }) : Response.json({ data: quiz }));
    render(<QuizComponent quizId="quiz-1" />);
    expect(await screen.findByText('Sedang Mengerjakan')).toBeDefined();
    expect((screen.getByRole('radio', { name: 'Opsi B' }) as HTMLInputElement).checked).toBe(true);
    expect(request.mock.calls.every(([, options]) => options?.method !== 'POST')).toBe(true);
  });
  it('opens a historical result directly and cannot start an obsolete assessment', async () => {
    request.mockImplementation(async url => {
      if (String(url).endsWith('/attempts')) return Response.json({ data: { items: [{ id: 'old-result', status: 'submitted', score: 100 }] } });
      if (String(url).endsWith('/attempts/old-result')) return Response.json({ data: { id: 'old-result', status: 'submitted', score: 100, passed: true, reviewAvailable: false, reviewMessage: 'Kunci belum tersedia.' } });
      return Response.json({ data: { ...quiz, canStartAttempt: false } });
    });
    render(<QuizComponent quizId="quiz-1" historyContext initialAttemptId="old-result" />);
    expect(await screen.findByText('Hasil Evaluasi')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Tutup Hasil' }));
    expect(await screen.findByText(/Versi ini hanya untuk/)).toBeDefined();
    expect((screen.getByRole('button', { name: 'Mulai / Lanjutkan Kuis' }) as HTMLButtonElement).disabled).toBe(true);
    expect(request.mock.calls.some(([url]) => String(url).endsWith('?history=1'))).toBe(true);
    expect(request.mock.calls.every(([, options]) => options?.method !== 'POST')).toBe(true);
  });
});
