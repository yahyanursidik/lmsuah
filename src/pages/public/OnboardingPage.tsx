import { useGetIdentity } from '@refinedev/core';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { SEOHead } from '../../components/public/SEOHead';
import { fetchWrapper } from '../../providers/dataProvider';
import { readJsonResponse } from '../../lib/api-response';
import { getErrorMessage } from '../../lib/error-message';

export function OnboardingPage() {
  const navigate = useNavigate();
  const { data: identity, refetch } = useGetIdentity<{ name?: string }>();
  const [draft, setName] = useState<string>();
  const name = draft ?? identity?.name ?? '';
  const [agreedTOS, setAgreedTOS] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    if (name.trim().length < 2) {
      setError('Masukkan nama lengkap minimal 2 karakter.');
      return;
    }
    if (!agreedTOS) {
      setError('Anda harus menyetujui Syarat & Ketentuan');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const profile = await fetchWrapper('/api/profile/me', {
        method: 'PUT',
        body: JSON.stringify({ name: name.trim() }),
      });
      if (!(await readJsonResponse(profile, '/api/profile/me')).data?.profile) {
        throw new Error('Profil belum dapat disimpan. Silakan coba lagi.');
      }
      const consent = await fetchWrapper('/api/privacy/consent', {
        method: 'POST',
        body: JSON.stringify({ consentType: 'TOS', version: '1.0.0' }),
      });
      if (!(await readJsonResponse(consent, '/api/privacy/consent')).data?.consent) {
        throw new Error('Persetujuan belum tercatat. Silakan coba lagi.');
      }
      await refetch();
      navigate('/dashboard', { replace: true });
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Pendaftaran belum selesai. Silakan coba lagi.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl px-4 py-8">
      <SEOHead title="Lengkapi profil" />
      <div className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-8">
        <h1 className="text-center text-2xl font-bold">Lengkapi profil peserta</h1>
        <p className="mt-2 text-center text-sm text-slate-600">
          Lengkapi data profil Anda dan setujui Syarat & Ketentuan untuk melanjutkan.
        </p>

        {error && (
          <div role="alert" className="mt-4 rounded-md bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-5">
          <div>
            <label htmlFor="name" className="block text-sm font-medium text-slate-700 mb-1">
              Nama Lengkap
            </label>
            <input
              id="name"
              autoComplete="name"
              type="text"
              value={name}
              maxLength={150} disabled={loading}
              onChange={(e) => setName(e.target.value)}
              placeholder="Masukkan nama Anda"
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
              required
            />
          </div>

          <div className="flex items-start gap-3 mt-2">
            <input
              id="tos"
              required
              type="checkbox"
              checked={agreedTOS}
              onChange={(e) => setAgreedTOS(e.target.checked)}
              className="mt-1 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
            />
            <label htmlFor="tos" className="text-sm text-slate-600">
              Saya menyetujui <Link to="/terms" target="_blank" className="font-semibold text-emerald-800 underline">Syarat & Ketentuan</Link> serta <Link to="/privacy" target="_blank" className="font-semibold text-emerald-800 underline">Kebijakan Privasi</Link> LMS Kajian YTS.
            </label>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="mt-4 w-full rounded-lg bg-emerald-700 py-3 font-semibold text-white transition-all hover:bg-emerald-800 disabled:opacity-50"
          >
            {loading ? 'Memproses...' : 'Selesaikan Pendaftaran'}
          </button>
        </form>
      </div>
    </div>
  );
}
