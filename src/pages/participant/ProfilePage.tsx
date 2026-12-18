import { usePortalLogout } from '@/lib/usePortalLogout';
import { readJsonResponse } from '@/lib/api-response';
import { fetchWrapper } from '@/providers/dataProvider';
import { getErrorMessage } from '@/lib/error-message';
import { useState } from 'react';
import { readPreferences, savePreferences, type Preferences } from '@/lib/learning-preferences';
import { AppImage } from '../../components/ui/AppImage';
import { useGetIdentity } from '@refinedev/core';
import { Bell, Check, CircleUserRound, LogOut, Mail, Save, ShieldCheck } from 'lucide-react';

type Identity = { id: string; name?: string; email?: string; role?: string; avatar?: string };

export function ProfilePage() {
  const { data: identity, isLoading, refetch } = useGetIdentity<Identity>();
  if (!identity?.id) return isLoading ? <p role="status">Memuat profil…</p>
    : <p role="alert">Profil belum dapat dimuat. <button type="button" className="dash-link" onClick={() => void refetch()}>Coba lagi</button></p>;
  return <Profile key={identity.id} identity={identity} refresh={refetch} />;
}

function Profile({ identity, refresh }: { identity: Identity; refresh: () => Promise<unknown> }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(identity.name || '');
  const [saving, setSaving] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [nameSaved, setNameSaved] = useState(false);
  const demo = identity.id.startsWith('demo-');
  const saveName = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving || demo) return;
    const value = name.trim();
    if (value.length < 2 || value.length > 150) {
      setProfileError('Nama harus terdiri dari 2 hingga 150 karakter.');
      return;
    }
    setSaving(true);
    setProfileError('');
    try {
      const response = await fetchWrapper('/api/profile/me', { method: 'PUT', body: JSON.stringify({ name: value }) });
      const body = await readJsonResponse(response, '/api/profile/me');
      if (body.data?.profile?.name !== value) throw new Error('Perubahan nama belum dapat dikonfirmasi.');
      await refresh();
      setNameSaved(true);
      setEditing(false);
    } catch (cause) {
      setProfileError(getErrorMessage(cause, 'Nama belum tersimpan. Silakan coba lagi.'));
    } finally { setSaving(false); }
  };
  const { logout, isLoggingOut, logoutError } = usePortalLogout();
  const [preferences, setPreferences] = useState(() => readPreferences(identity.id));
  const [saved, setSaved] = useState<boolean>();
  const [original, setOriginal] = useState(preferences);
  const modified = (Object.keys(original) as Array<keyof Preferences>).some(key => original[key] !== preferences[key]);
  const save = () => {
    const success = savePreferences(identity.id, preferences);
    if (success) setOriginal(preferences);
    setSaved(success);
  };
  const options: Array<{ key: keyof Preferences; label: string; helper: string }> = [
    {
      key: 'scheduleReminder',
      label: 'Pengingat jadwal kajian',
      helper: 'Tampilkan jadwal terdekat dari kajian yang diikuti di ringkasan belajar.',
    },
    {
      key: 'progressReminder',
      label: 'Pengingat melanjutkan belajar',
      helper: 'Tampilkan jumlah pertemuan yang belum selesai di ringkasan belajar.',
    },
    {
      key: 'autoplay',
      label: 'Buka pertemuan berikutnya otomatis',
      helper: 'Saat Anda menandai materi selesai, buka pertemuan berikutnya jika tidak ada kuis atau draf catatan.',
    },
  ];

  return (
    <div className="space-y-6">
      <header>
        <h1 className="break-words text-2xl font-bold tracking-tight text-slate-950">Profil & Preferensi</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
          Periksa identitas akun dan atur pengalaman belajar pada perangkat ini.
        </p>
      </header>
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,.7fr)_minmax(0,1.3fr)]">
        <section className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-6">
          <div className="flex items-center gap-4">
            <AppImage
              src={identity?.avatar}
              kind="avatar"
              alt="Foto profil"
              className="h-16 w-16 rounded-xl border border-stone-200 object-cover"
            />
            <div className="min-w-0">
              <h2 className="break-words text-lg font-bold text-slate-950">
                {identity?.name || 'Peserta Kajian'}
              </h2>
              <p className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
                <ShieldCheck className="h-3.5 w-3.5" /> Akun peserta
              </p>
            </div>
          </div>
          {!demo && (editing ? <form onSubmit={saveName} className="mt-4 space-y-2">
            <label className="block text-sm font-semibold" htmlFor="account-name">Nama tampilan</label>
            <input autoFocus id="account-name" autoComplete="name" maxLength={150} value={name}
              disabled={saving} aria-invalid={!!profileError} onChange={event => { setName(event.target.value); setProfileError(''); }}
              className="min-h-11 w-full rounded-lg border border-stone-300 px-3" />
            {profileError && <p role="alert" className="text-sm text-rose-800">{profileError}</p>}
            <div className="flex flex-wrap gap-x-4">
              <button type="submit" className="portal-button portal-button--primary" disabled={saving}>{saving ? 'Menyimpan…' : 'Simpan nama'}</button>
              <button type="button" className="min-h-11 text-sm font-semibold text-slate-700" disabled={saving} onClick={() => setEditing(false)}>Batal</button>
            </div>
          </form> : <button type="button" className="dash-link mt-1" onClick={() => {
            setName(identity.name || ''); setNameSaved(false); setProfileError(''); setEditing(true);
          }}>Ubah nama</button>)}
          {nameSaved && <p role="status" className="text-sm text-emerald-800">Nama tersimpan.</p>}
          <dl className="mt-4 space-y-4 border-t border-stone-200 pt-5">
            <div>
              <dt className="text-[11px] font-bold uppercase tracking-wide text-slate-600">Email</dt>
              <dd className="mt-1 flex min-w-0 items-center gap-2 text-sm text-slate-700">
                <Mail className="h-4 w-4 shrink-0 text-slate-600" />
                <span className="[overflow-wrap:anywhere]">{identity.email || 'Belum tersedia'}</span>
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-bold uppercase tracking-wide text-slate-600">ID akun</dt>
              <dd className="mt-1 break-all font-mono text-xs text-slate-500">{identity?.id || '—'}</dd>
            </div>
          </dl>
          <p className="mt-5 rounded-lg bg-stone-100 px-3 py-3 text-xs leading-5 text-slate-500">
            {demo ? 'Profil demo tidak dapat diubah.' : 'Email mengikuti akun yang digunakan saat masuk.'}
          </p>
        </section>
        <section className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-6">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-800">
              <Bell className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-bold text-slate-950">Preferensi belajar</h2>
              <p className="mt-1 text-xs text-slate-500">Disimpan secara privat di browser ini.</p>
            </div>
          </div>
          <div className="mt-5 divide-y divide-stone-200">
            {options.map((option) => (
              <label
                key={option.key}
                className="flex cursor-pointer items-start justify-between gap-4 py-4 first:pt-0"
              >
                <span>
                  <span className="block text-sm font-bold text-slate-800">{option.label}</span>
                  <span className="mt-1 block max-w-xl text-xs leading-5 text-slate-500">
                    {option.helper}
                  </span>
                </span>
                <input
                  type="checkbox"
                  checked={preferences[option.key]}
                  onChange={(event) => {
                    setSaved(undefined);
                    setPreferences({ ...preferences, [option.key]: event.target.checked });
                  }}
                  className="mt-1 h-5 w-5 shrink-0 accent-emerald-700"
                />
              </label>
            ))}
          </div>
          <div className="mt-5 flex flex-col gap-2 border-t border-stone-200 pt-5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            {saved === false ? <span role="alert" className="text-sm text-rose-800">Gagal menyimpan. Periksa izin penyimpanan browser.</span> :
              <span role="status" className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-800">
                {modified && "Perubahan belum disimpan"}
                {saved && <><Check className="h-4 w-4" /> Preferensi tersimpan</>}
              </span>}
            {modified && <button type="button" className="min-h-11 text-sm font-semibold text-slate-700"
              onClick={() => { setPreferences(original); setSaved(undefined); }}>Batalkan perubahan</button>}
            <button
              type="button"
              disabled={!modified}
              onClick={save}
              className="inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-emerald-700 px-4 text-sm font-bold text-white disabled:bg-slate-600 hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 active:bg-emerald-900"
            >
              <Save className="h-4 w-4" /> Simpan preferensi
            </button>
          </div>
        </section>
      </div>
      <section className="flex flex-col gap-4 rounded-2xl border border-rose-200 bg-rose-50 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <CircleUserRound className="mt-0.5 h-5 w-5 shrink-0 text-rose-700" />
          <div>
            <h2 className="text-sm font-bold text-rose-900">Sesi akun</h2>
            <p className="mt-1 text-xs leading-5 text-rose-700">
              Keluar dari portal pada perangkat ini. Catatan lokal tetap tersimpan di browser.
            </p>
            {logoutError && <p role="alert" className="mt-2 text-sm text-rose-900">{logoutError}</p>}
          </div>
        </div>
        <button
          type="button"
          onClick={() => logout()}
          disabled={isLoggingOut}
          className="inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-rose-300 bg-white px-4 text-sm font-bold text-rose-800 hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-700 disabled:cursor-not-allowed disabled:opacity-55"
        >
          <LogOut className="h-4 w-4" /> {isLoggingOut ? 'Keluar…' : 'Keluar dari akun'}
        </button>
      </section>
    </div>
  );
}
