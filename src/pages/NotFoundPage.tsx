import { Link } from 'react-router-dom';
import { SEOHead } from '../components/public/SEOHead';

export function NotFoundPage() {
  return (
    <div className="mx-auto max-w-xl px-5 py-16 text-center">
      <SEOHead title="Halaman tidak ditemukan" />
      <p className="font-semibold text-emerald-800">404</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight">Halaman tidak ditemukan</h1>
      <p className="mt-3 text-slate-600">Periksa alamat halaman atau cari kembali kajian di katalog.</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link to="/programs" className="inline-flex min-h-11 items-center rounded-lg bg-emerald-800 px-5 font-semibold text-white hover:bg-emerald-900">Buka katalog</Link>
        <Link to="/" className="inline-flex min-h-11 items-center px-2 font-semibold text-emerald-800 hover:underline">Kembali ke Beranda</Link>
      </div>
    </div>
  );
}
